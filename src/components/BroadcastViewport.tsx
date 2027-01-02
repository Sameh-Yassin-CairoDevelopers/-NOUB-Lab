import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  ActiveStudioSetId,
  AnchorSlot,
  AnchorSlotConfig,
  BreakBumperType,
  BroadcastOverlayState,
  CameraMotionId,
  CameraShotId,
  CharacterCandidateId,
  ComparisonCameraFocus,
  CustomCameraPose,
  ExportQuality,
  GraphicCue,
  ShowTheme,
  StudioConceptPreviewId,
  StudioDecorState,
  VisemeKeyframe,
} from '../types/studio';
import type { LangId } from './ThemeSystem';
import { buildStudioEnvironmentScene } from '../studio/studioTextures';
import { createStudioAnchor, type StudioAnchorController } from '../studio/anchorRig';
import { buildBroadcastStudio, type BroadcastStudioRig } from '../studio/buildBroadcastStudio';
import {
  getCameraShotForSet,
  getStudioAnchorPlacements,
} from '../studio/showCatalog';
import { getAnchorPersona } from '../studio/anchorCatalog';
import { broadcastAudio } from '../studio/audioEngine';
import { voiceSynthesisService } from '../studio/voiceSynthesisService';
import { getTransparentCutout, loadCutoutDataUrl } from '../studio/imageCutout';
import {
  createCharacterComparisonStage,
  type CharacterComparisonStage,
} from '../studio/characterComparison';
import { getComparisonCameraPreset } from '../studio/characterComparisonData';
import { assetUrl } from '../utils/assetUrl';
import type { CharacterDnaProfile, PerformanceStateId } from '../studio/characterDna';
import type { AdTemplateId, AdvertiserBrandKit } from '../studio/advertiserBrandKits';
import { BrandAdOverlay } from './BrandAdOverlay';

export interface AudioMuxBenchmarkResult {
  blobUrl: string;
  sizeKb: number;
  mimeType: string;
  videoTracks: number;
  audioTracks: number;
  sampleRate: number;
  durationSec: number;
}

export interface StartRecordingOptions {
  demoId?: string;
  filenamePrefix?: string;
  suppressAutoDownload?: boolean;
  onRecordedBlob?: (blob: Blob, mimeType: string, durationSec: number) => void;
}

export interface BroadcastViewportHandle {
  startRecording: (withMicAudio?: boolean, options?: StartRecordingOptions) => Promise<boolean>;
  stopRecording: () => void;
  resetCamera: () => void;
  getCurrentCameraPose: () => CustomCameraPose | null;
  captureSnapshot: (options?: { includeHud?: boolean }) => string | null;
  runAudioMuxBenchmark: () => Promise<AudioMuxBenchmarkResult | null>;
}

export interface DialogueCaptionState {
  speakerName: string;
  text: string;
}

export interface BroadcastViewportProps {
  lang: LangId;
  show: ShowTheme;
  studioPreview: StudioConceptPreviewId;
  decorState: StudioDecorState;
  comparisonMode: boolean;
  comparisonFocus: ComparisonCameraFocus;
  comparisonActiveSpeaker: 'all' | CharacterCandidateId | null;
  comparisonProgress01: number;
  comparisonTimeline: VisemeKeyframe[] | null;
  reelsSafeGuide: boolean;
  slotA: AnchorSlotConfig;
  slotB: AnchorSlotConfig;
  slotC?: AnchorSlotConfig | null;
  activeSpeaker: AnchorSlot | null;
  activeSpeakerSlot?: 'A' | 'B' | 'C' | null;
  isMouthSpeaking?: boolean;
  allowHeldProps?: boolean;
  speechProgress01: number;
  activeTimeline: VisemeKeyframe[] | null;
  cameraShot: CameraShotId;
  cameraMotion: CameraMotionId;
  cameraCutTick: number;
  customCameraPose?: CustomCameraPose | null;
  activeGraphicCue?: GraphicCue | null;
  dialogueCaption?: DialogueCaptionState | null;
  hideLowerThirdDuringCaptions?: boolean;
  customOutroTitle?: string | null;
  exportQuality?: ExportQuality;
  overlay: BroadcastOverlayState;
  activeBreak: { type: BreakBumperType; progress01: number } | null;
  characterDnaA?: CharacterDnaProfile;
  characterDnaB?: CharacterDnaProfile;
  performanceState?: PerformanceStateId;
  presenterDrivenMotion?: boolean;
  activeBrandAd?: { kit: AdvertiserBrandKit; templateId: AdTemplateId } | null;
  onDismissBrandAd?: () => void;
  spatialPlaceMode?: boolean;
  onSpatialStageClick?: (pos: [number, number, number]) => void;
  framingOverlay?: 'none' | 'split_screen' | 'presenter_gfx' | 'product_spotlight';
  isRecording: boolean;
  recordingSec: number;
  onRecordingChange: (recording: boolean) => void;
  onRecordingTick: (sec: number) => void;
  onRecordingError: (msg: string) => void;
}

function drawRoundedRectCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function resolveActiveSponsorKind(
  overlay: BroadcastOverlayState,
  elapsedSec: number,
): '4b' | 'lambada' {
  if (overlay.sponsorRotationMode === '4b') return '4b';
  if (overlay.sponsorRotationMode === 'lambada') return 'lambada';
  return Math.floor(elapsedSec / 7) % 2 === 0 ? '4b' : 'lambada';
}

function drawGraphicCueOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cue: GraphicCue | null | undefined,
  accentHex: string,
  lang: LangId,
  elapsedSec = 0,
) {
  if (!cue) return;
  const hasBullets = Boolean(cue.bullets && cue.bullets.length > 0);
  const hasBars = Boolean(cue.chartBars && cue.chartBars.length > 0);
  const bullets = cue.bullets ?? [];
  const bars = cue.chartBars ?? [];

  const cw = hasBullets || hasBars ? Math.min(490, w * 0.41) : Math.min(430, w * 0.36);
  const baseHeaderH = cue.subtitle ? 74 : 56;
  const bulletsH = hasBullets ? bullets.length * 30 + 14 : 0;
  const barsH = hasBars ? bars.length * 36 + 16 : 0;
  const ch = baseHeaderH + bulletsH + barsH;

  let cx = lang === 'ar' ? w - cw - 36 : 36;
  let cy = 96;
  if (cue.position === 'top_end') cx = lang === 'ar' ? 36 : w - cw - 36;
  else if (cue.position === 'bottom_start') {
    cy = h - 220 - Math.max(0, ch - 80);
  } else if (cue.position === 'center_card') {
    cx = (w - cw) / 2;
    cy = Math.round(h * 0.16);
  }

  const cardAccent = cue.accentHex || accentHex;
  const cueRelProgress = Math.min(1, Math.max(0.15, (elapsedSec - cue.startSec + 0.4) / 1.4));

  ctx.save();
  drawRoundedRectCanvas(ctx, cx, cy, cw, ch, 14);
  ctx.fillStyle = 'rgba(7, 16, 29, 0.93)';
  ctx.fill();
  ctx.strokeStyle = cardAccent;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const tx = lang === 'ar' ? cx + cw - 18 : cx + 18;
  ctx.textAlign = lang === 'ar' ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  if (cue.badgeText) {
    ctx.fillStyle = cardAccent;
    ctx.font = '800 12px "Cairo", sans-serif';
    ctx.fillText(cue.badgeText, tx, cy + 17);
  }
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 18px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(cue.title.slice(0, 48), tx, cy + (cue.subtitle ? 38 : 30));
  if (cue.subtitle) {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '600 13px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(cue.subtitle.slice(0, 62), tx, cy + 59);
  }

  let cursorY = cy + baseHeaderH;
  if (hasBullets) {
    bullets.forEach((b, idx) => {
      const revealAlpha = Math.max(0.25, Math.min(1, cueRelProgress * bullets.length - idx * 0.35));
      ctx.save();
      ctx.globalAlpha = revealAlpha;
      const dotX = lang === 'ar' ? cx + cw - 24 : cx + 24;
      ctx.fillStyle = cardAccent;
      ctx.beginPath();
      ctx.arc(dotX, cursorY + 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F1F5F9';
      ctx.font = '700 14px "Cairo", "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(b.slice(0, 56), lang === 'ar' ? dotX - 14 : dotX + 14, cursorY + 13);
      ctx.restore();
      cursorY += 30;
    });
    cursorY += 6;
  }

  if (hasBars) {
    const barW = cw - 40;
    const barStartX = cx + 20;
    bars.forEach((bar) => {
      const pct = Math.max(4, Math.min(100, bar.valuePct));
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 13px "Cairo", "IBM Plex Sans Arabic", sans-serif';
      ctx.textAlign = lang === 'ar' ? 'right' : 'left';
      ctx.fillText(bar.label.slice(0, 40), lang === 'ar' ? barStartX + barW : barStartX, cursorY + 8);
      ctx.textAlign = lang === 'ar' ? 'left' : 'right';
      ctx.fillStyle = bar.colorHex || cardAccent;
      ctx.fillText(`${pct}%`, lang === 'ar' ? barStartX : barStartX + barW, cursorY + 8);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.2)';
      drawRoundedRectCanvas(ctx, barStartX, cursorY + 18, barW, 9, 4);
      ctx.fill();

      const fillW = (barW * pct * Math.min(1, cueRelProgress)) / 100;
      ctx.fillStyle = bar.colorHex || cardAccent;
      drawRoundedRectCanvas(ctx, lang === 'ar' ? barStartX + barW - fillW : barStartX, cursorY + 18, fillW, 9, 4);
      ctx.fill();
      cursorY += 36;
    });
  }
  ctx.restore();
}

function drawDialogueCaptionOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  caption: DialogueCaptionState | null | undefined,
  overlay: BroadcastOverlayState,
  accentHex: string,
  lang: LangId,
  suppressLowerThird = true,
) {
  if (!caption || !caption.text.trim()) return;
  const tickerH = overlay.showTicker ? 42 : 0;
  const hasVisibleLowerBanner = (overlay.showLowerThird || overlay.showSponsor) && !suppressLowerThird;
  const lowerThirdSpace = hasVisibleLowerBanner ? 128 : 22;
  const boxW = Math.min(w - 110, 960);
  const boxH = 54;
  const bx = (w - boxW) / 2;
  const by = h - tickerH - lowerThirdSpace - boxH;

  ctx.save();
  drawRoundedRectCanvas(ctx, bx, by, boxW, boxH, 10);
  ctx.fillStyle = 'rgba(4, 10, 20, 0.88)';
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const label = `${caption.speakerName}:  ${caption.text}`.slice(0, 118);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 18px "Cairo", "IBM Plex Sans Arabic", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, by + boxH / 2 + 1);
  if (lang === 'ar') {
    ctx.direction = 'rtl';
  }
  ctx.restore();
}

function drawBroadcastHudOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  overlay: BroadcastOverlayState,
  show: ShowTheme,
  elapsedSec: number,
  lang: LangId,
  sponsorLogoImg: HTMLImageElement | null,
  lambadaX5Img: HTMLImageElement | null,
  activeGraphicCue?: GraphicCue | null,
  dialogueCaption?: DialogueCaptionState | null,
  hideLowerThirdDuringCaptions = true,
) {
  // Channel bug (top-end)
  if (overlay.showChannelBug) {
    const bw = 186;
    const bh = 54;
    const bx = lang === 'ar' ? w - bw - 34 : 34;
    const by = 28;
    ctx.fillStyle = 'rgba(7, 14, 24, 0.88)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = show.accentHex;
    ctx.fillRect(bx, by + bh - 4, bw, 4);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 22px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NOUB Studio', bx + bw / 2, by + bh / 2 - 2);

    if (overlay.liveBadge) {
      const lx = lang === 'ar' ? bx - 84 : bx + bw + 8;
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(lx, by + 10, 76, 34);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 16px "Cairo", sans-serif';
      ctx.fillText(lang === 'ar' ? 'مباشر' : 'LIVE', lx + 38, by + 27);
    }
  }

  const hasActiveCaption = Boolean(dialogueCaption && dialogueCaption.text.trim());
  const suppressLowerThird = hideLowerThirdDuringCaptions && hasActiveCaption;

  drawGraphicCueOnCanvas(ctx, w, h, activeGraphicCue, show.accentHex, lang, elapsedSec);
  drawDialogueCaptionOnCanvas(
    ctx,
    w,
    h,
    dialogueCaption,
    overlay,
    show.accentHex,
    lang,
    suppressLowerThird,
  );

  const tickerH = overlay.showTicker ? 42 : 0;
  const hasHeadline =
    overlay.showLowerThird && Boolean(overlay.lowerThirdTitle || overlay.lowerThirdSubtitle);

  // Unified Bottom Lower-Third Broadcast Headline + Alternating Sponsor (hidden during captions when requested)
  if ((hasHeadline || overlay.showSponsor) && !suppressLowerThird) {
    const padX = 42;
    const sponsorBlockW = overlay.showSponsor ? 286 : 0;
    const headlineBlockW = hasHeadline ? Math.min(w - padX * 2 - sponsorBlockW - 24, 790) : 0;
    const boxW = headlineBlockW + sponsorBlockW;
    const boxH = 94;
    const bx = lang === 'ar' ? w - boxW - padX : padX;
    const by = h - tickerH - boxH - 22;

    ctx.fillStyle = 'rgba(6, 13, 22, 0.92)';
    ctx.fillRect(bx, by, boxW, boxH);

    // Accent side bar
    ctx.fillStyle = show.accentHex;
    ctx.fillRect(lang === 'ar' ? bx + boxW - 8 : bx, by, 8, boxH);

    if (hasHeadline) {
      const headX = lang === 'ar' ? bx + boxW - 24 : bx + 24;
      ctx.textAlign = lang === 'ar' ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = show.accentHex;
      ctx.font = '700 17px "Cairo", "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(
        overlay.lowerThirdSubtitle || (lang === 'ar' ? show.nameAr : show.nameEn),
        headX,
        by + 27,
      );

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 24px "Cairo", "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(overlay.lowerThirdTitle, headX, by + 63);
    }

    if (overlay.showSponsor) {
      const sponsorX = lang === 'ar' ? bx : bx + headlineBlockW;
      if (hasHeadline) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        const divX = lang === 'ar' ? sponsorX + sponsorBlockW : sponsorX;
        ctx.fillRect(divX, by + 12, 1, boxH - 24);
      }

      const activeSponsor = resolveActiveSponsorKind(overlay, elapsedSec);
      const isLambada = activeSponsor === 'lambada';
      const logoSize = 56;
      const lbx = lang === 'ar' ? sponsorX + sponsorBlockW - logoSize - 14 : sponsorX + 14;
      const lby = by + (boxH - logoSize) / 2;

      // Soft colored halo tray (zero white rectangular boxes!)
      ctx.save();
      drawRoundedRectCanvas(ctx, lbx, lby, logoSize, logoSize, 12);
      ctx.fillStyle = isLambada ? 'rgba(91, 33, 182, 0.42)' : 'rgba(56, 189, 248, 0.18)';
      ctx.fill();
      ctx.strokeStyle = isLambada ? 'rgba(251, 191, 36, 0.65)' : 'rgba(125, 211, 252, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const rawImg = isLambada ? lambadaX5Img : sponsorLogoImg;
      const cutout = getTransparentCutout(rawImg, isLambada ? 'flood-product' : 'chroma-logo');
      if (cutout) {
        const cw = cutout.canvas.width;
        const ch = cutout.canvas.height;
        const r = Math.min((logoSize - 8) / cw, (logoSize - 8) / ch);
        const dw = cw * r;
        const dh = ch * r;
        ctx.drawImage(cutout.canvas, lbx + (logoSize - dw) / 2, lby + (logoSize - dh) / 2, dw, dh);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 20px "Cairo", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isLambada ? 'LAM' : '4B', lbx + logoSize / 2, lby + logoSize / 2 + 1);
      }
      ctx.restore();

      const tx = lang === 'ar' ? lbx - 12 : lbx + logoSize + 12;
      ctx.textAlign = lang === 'ar' ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isLambada ? '#FBBF24' : '#38BDF8';
      ctx.font = '700 11px "Cairo", sans-serif';
      ctx.fillText(
        isLambada
          ? lang === 'ar'
            ? 'برعاية لمبادا · أوشن فودز'
            : 'SPONSORED BY LAMBADA'
          : lang === 'ar'
            ? 'برعاية فور بي 4B'
            : 'SPONSORED BY 4B',
        tx,
        by + 24,
      );

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 14px "Cairo", sans-serif';
      ctx.fillText(
        (isLambada
          ? lang === 'ar'
            ? 'لمبادا إكس 5 وميكس'
            : 'Lambada X5 & Mix'
          : lang === 'ar'
            ? overlay.sponsorLabelAr
            : overlay.sponsorLabelEn
        ).slice(0, 24),
        tx,
        by + 48,
      );

      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 11px "Cairo", sans-serif';
      ctx.fillText(
        (isLambada
          ? lang === 'ar'
            ? 'طعم الويفر والشوكولاتة الأصلي'
            : 'Original Wafer & Chocolate'
          : lang === 'ar'
            ? overlay.sponsorTaglineAr
            : overlay.sponsorTaglineEn
        ).slice(0, 28),
        tx,
        by + 70,
      );
    }
  }

  // Bottom scrolling news ticker
  if (overlay.showTicker && overlay.tickerText) {
    const ty = h - tickerH;
    ctx.fillStyle = 'rgba(8, 16, 28, 0.95)';
    ctx.fillRect(0, ty, w, tickerH);
    ctx.fillStyle = show.accentHex;
    ctx.fillRect(0, ty, w, 3);

    const speed = 95;
    const text = `   •   ${overlay.tickerText}   •   ${overlay.tickerText}   `;
    ctx.font = '600 19px "Cairo", "IBM Plex Sans Arabic", sans-serif';
    const tw = Math.max(400, ctx.measureText(text).width / 2);
    const offset = (elapsedSec * speed) % tw;
    ctx.fillStyle = '#F1F5F9';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const startX = lang === 'ar' ? -tw + offset : -offset;
    ctx.fillText(text, startX, ty + tickerH / 2 + 1);
  }
}

function drawBreakOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  activeBreak: { type: BreakBumperType; progress01: number },
  lang: LangId,
  sponsorLogoImg: HTMLImageElement | null,
  lambadaX5Img: HTMLImageElement | null,
  lambadaMixImg: HTMLImageElement | null,
  customOutroTitle?: string | null,
) {
  const p = Math.max(0, Math.min(1, activeBreak.progress01));
  const fadeIn = Math.min(1, p / 0.12);
  const fadeOut = Math.min(1, (1 - p) / 0.12);
  const alpha = Math.min(fadeIn, fadeOut);
  const slideEase = 1 - Math.pow(1 - Math.min(1, p / 0.22), 3);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  if (activeBreak.type === 'channel_ident' || activeBreak.type === 'show_outro') {
    const isOutro = activeBreak.type === 'show_outro';
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#040B18');
    bg.addColorStop(0.5, isOutro ? '#102A45' : '#0B2242');
    bg.addColorStop(1, '#040B18');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const sweepX = -w * 0.4 + p * w * 1.8;
    const sweep = ctx.createLinearGradient(sweepX - 180, 0, sweepX + 180, 0);
    sweep.addColorStop(0, 'rgba(34,211,238,0)');
    sweep.addColorStop(0.5, 'rgba(34,211,238,0.22)');
    sweep.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isOutro) {
      ctx.fillStyle = '#38BDF8';
      ctx.font = '700 22px "Cairo", sans-serif';
      ctx.fillText(lang === 'ar' ? 'نهاية الحلقة · شكراً لمتابعتكم' : 'END OF BROADCAST · THANK YOU FOR WATCHING', w / 2, h / 2 - 110);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 44px "Cairo", sans-serif';
      ctx.fillText((customOutroTitle || 'NOUB Studio').slice(0, 56), w / 2, h / 2 - 42);

      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(w / 2 - 160 * slideEase, h / 2 + 12, 320 * slideEase, 5);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '800 30px "Cairo", sans-serif';
      ctx.fillText('NOUB Studio', w / 2, h / 2 + 64);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 20px "Cairo", sans-serif';
      ctx.fillText('Human-led. Intelligence-assisted.', w / 2, h / 2 + 106);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 92px "Cairo", sans-serif';
      ctx.fillText('NOUB Studio', w / 2, h / 2 - 22);

      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(w / 2 - 140 * slideEase, h / 2 + 34, 280 * slideEase, 6);

      ctx.fillStyle = '#FBBF24';
      ctx.font = '700 28px "Cairo", sans-serif';
      ctx.fillText('Human-led. Intelligence-assisted.', w / 2, h / 2 + 86);
    }
  } else if (activeBreak.type === 'ad_4b') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#06152B');
    bg.addColorStop(0.55, '#0E3A7A');
    bg.addColorStop(1, '#051225');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Animated diagonal highway lane pulse
    ctx.strokeStyle = 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const y = h * (0.2 + i * 0.22);
      ctx.beginPath();
      ctx.setLineDash([44, 34]);
      ctx.lineDashOffset = -p * 460;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y - 50);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Top sponsor label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7DD3FC';
    ctx.font = '700 22px "Cairo", sans-serif';
    ctx.fillText(lang === 'ar' ? 'فاصل إعلاني · الراعي الرسمي' : 'COMMERCIAL BREAK · OFFICIAL SPONSOR', w / 2, 76);

    // Luminous sky halo crest for official transparent 4B cutout (zero white box!)
    const cardW = 240;
    const cardH = 200;
    const cardY = 128 + (1 - slideEase) * 40;
    drawRoundedRectCanvas(ctx, w / 2 - cardW / 2, cardY, cardW, cardH, 32);
    const crestGrad = ctx.createRadialGradient(
      w / 2,
      cardY + cardH / 2,
      14,
      w / 2,
      cardY + cardH / 2,
      cardW * 0.65,
    );
    crestGrad.addColorStop(0, 'rgba(186, 230, 253, 0.34)');
    crestGrad.addColorStop(1, 'rgba(14, 58, 122, 0.55)');
    ctx.fillStyle = crestGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.stroke();

    const cut4b = getTransparentCutout(sponsorLogoImg, 'chroma-logo');
    if (cut4b) {
      const cw = cut4b.canvas.width;
      const ch = cut4b.canvas.height;
      const r = Math.min((cardW - 36) / cw, (cardH - 28) / ch);
      const dw = cw * r;
      const dh = ch * r;
      ctx.drawImage(cut4b.canvas, (w - dw) / 2, cardY + (cardH - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '900 100px "Cairo", sans-serif';
      ctx.fillText('4B', w / 2, cardY + cardH / 2 + 4);
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 44px "Cairo", sans-serif';
    ctx.fillText(
      lang === 'ar' ? 'تطبيق فور بي 4B لنقل الركاب الذكي' : '4B Smart Passenger Transport',
      w / 2,
      392,
    );

    ctx.fillStyle = '#BAE6FD';
    ctx.font = '700 24px "Cairo", sans-serif';
    ctx.fillText(
      lang === 'ar'
        ? 'رحلتك أسرع وأكثر أماناً في كل مكان بمصر'
        : 'Faster, safer, smarter rides across Egypt',
      w / 2,
      446,
    );

    // 3 benefit pills
    const pills =
      lang === 'ar'
        ? ['سعر عادل وثابت', 'أمان وتتبع لحظي', 'إنصاف الكابتن والعميل']
        : ['Fair Upfront Fares', 'Live GPS Safety', 'Captain & Rider First'];
    const pw = 260;
    const gap = 24;
    const totalW = pills.length * pw + (pills.length - 1) * gap;
    const startX = (w - totalW) / 2;
    pills.forEach((label, idx) => {
      const px = startX + idx * (pw + gap);
      drawRoundedRectCanvas(ctx, px, 502, pw, 58, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125,211,252,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '800 22px "Cairo", sans-serif';
      ctx.fillText(label, px + pw / 2, 531);
    });

    // Bottom progress bar
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, h - 10, w * p, 10);
  } else if (activeBreak.type === 'ad_lambada') {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#24073B');
    bg.addColorStop(0.5, '#4F167A');
    bg.addColorStop(1, '#1A052B');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle golden shimmer beam
    const shineX = -200 + p * (w + 400);
    const shimmer = ctx.createLinearGradient(shineX - 140, 0, shineX + 140, 0);
    shimmer.addColorStop(0, 'rgba(251,191,36,0)');
    shimmer.addColorStop(0.5, 'rgba(251,191,36,0.16)');
    shimmer.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = shimmer;
    ctx.fillRect(0, 0, w, h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FDE68A';
    ctx.font = '700 22px "Cairo", sans-serif';
    ctx.fillText(
      lang === 'ar' ? 'فاصل إعلاني · أوشن فودز' : 'COMMERCIAL BREAK · OCEAN FOODS',
      w / 2,
      72,
    );

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 46px "Cairo", sans-serif';
    ctx.fillText(
      lang === 'ar' ? 'لمبادا — طعم الويفر والشوكولاتة الأصلي' : 'Lambada — Original Wafer & Chocolate Taste',
      w / 2,
      132,
    );

    // Two real sliding product pack cutouts (X5 & Mix) on rich velvet studio trays (no white boxes!)
    const cw = 430;
    const ch = 300;
    const cy = 200;
    const offset = (1 - slideEase) * 90;

    // Tray 1: Lambada X5
    const x1 = w / 2 - cw - 28 - offset;
    drawRoundedRectCanvas(ctx, x1, cy, cw, ch, 28);
    ctx.fillStyle = 'rgba(30, 8, 52, 0.72)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
    ctx.stroke();
    const cutX5 = getTransparentCutout(lambadaX5Img, 'flood-product');
    if (cutX5) {
      const r = Math.min((cw - 36) / cutX5.canvas.width, (ch - 36) / cutX5.canvas.height);
      const dw = cutX5.canvas.width * r;
      const dh = cutX5.canvas.height * r;
      ctx.drawImage(cutX5.canvas, x1 + (cw - dw) / 2, cy + (ch - dh) / 2, dw, dh);
    }

    // Tray 2: Lambada Mix
    const x2 = w / 2 + 28 + offset;
    drawRoundedRectCanvas(ctx, x2, cy, cw, ch, 28);
    ctx.fillStyle = 'rgba(6, 44, 34, 0.72)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
    ctx.stroke();
    const cutMix = getTransparentCutout(lambadaMixImg, 'flood-product');
    if (cutMix) {
      const r = Math.min((cw - 36) / cutMix.canvas.width, (ch - 36) / cutMix.canvas.height);
      const dw = cutMix.canvas.width * r;
      const dh = cutMix.canvas.height * r;
      ctx.drawImage(cutMix.canvas, x2 + (cw - dw) / 2, cy + (ch - dh) / 2, dw, dh);
    }

    ctx.fillStyle = '#FDE68A';
    ctx.font = '800 26px "Cairo", sans-serif';
    ctx.fillText(
      lang === 'ar' ? 'لمبادا إكس 5 أهرامات  •  لمبادا ميكس حلاوة × شوكولاتة' : 'Lambada X5 Pyramids  •  Lambada Mix',
      w / 2,
      556,
    );

    ctx.fillStyle = '#E9D5FF';
    ctx.font = '700 20px "Cairo", sans-serif';
    ctx.fillText('OCEAN FOODS · LAMBADA', w / 2, 602);

    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, h - 10, w * p, 10);
  }

  ctx.restore();
}

export const BroadcastViewport = React.forwardRef<BroadcastViewportHandle, BroadcastViewportProps>(
  (props, ref) => {
    const {
      lang,
      show,
      studioPreview,
      decorState,
      comparisonMode,
      comparisonFocus,
      comparisonActiveSpeaker,
      comparisonProgress01,
      comparisonTimeline,
      reelsSafeGuide,
      slotA,
      slotB,
      slotC = null,
      activeSpeaker,
      activeSpeakerSlot = null,
      isMouthSpeaking = false,
      allowHeldProps = true,
      speechProgress01,
      activeTimeline,
      cameraShot,
      cameraMotion,
      cameraCutTick,
      customCameraPose = null,
      activeGraphicCue = null,
      dialogueCaption = null,
      hideLowerThirdDuringCaptions = true,
      customOutroTitle = null,
      exportQuality = '720p',
      overlay,
      activeBreak,
      characterDnaA,
      characterDnaB,
      performanceState = 'explain',
      presenterDrivenMotion = false,
      activeBrandAd = null,
      onDismissBrandAd,
      spatialPlaceMode = false,
      onSpatialStageClick,
      framingOverlay = 'none',
      onRecordingChange,
      onRecordingTick,
      onRecordingError,
    } = props;

    const activeSetId: ActiveStudioSetId =
      studioPreview !== 'none' ? studioPreview : show.layoutId;

    const mountRef = useRef<HTMLDivElement | null>(null);
    const [loadingA, setLoadingA] = useState(true);
    const [loadingB, setLoadingB] = useState(true);
    const [loadingComparison, setLoadingComparison] = useState(false);
    const [tickerOffsetSec, setTickerOffsetSec] = useState(0);

    // Transparent cutout data URLs for DOM <img> tags (zero white boxes!)
    const [sponsorCutoutUrl, setSponsorCutoutUrl] = useState<string | null>(null);
    const [lambadaX5CutoutUrl, setLambadaX5CutoutUrl] = useState<string | null>(null);
    const [lambadaMixCutoutUrl, setLambadaMixCutoutUrl] = useState<string | null>(null);

    // Preload sponsor custom logo + Ocean Foods Lambada real product photos for 3D props & WebM export
    const sponsorLogoImgRef = useRef<HTMLImageElement | null>(null);
    const lambadaX5ImgRef = useRef<HTMLImageElement | null>(null);
    const lambadaMixImgRef = useRef<HTMLImageElement | null>(null);

    useEffect(() => {
      let alive = true;
      const x5 = new Image();
      x5.crossOrigin = 'anonymous';
      x5.onload = () => {
        lambadaX5ImgRef.current = x5;
        const cut = getTransparentCutout(x5, 'flood-product');
        if (alive && cut) setLambadaX5CutoutUrl(cut.dataUrl);
      };
      x5.src = assetUrl('assets/aistudio/images__1__d286d020.jpg');

      const mix = new Image();
      mix.crossOrigin = 'anonymous';
      mix.onload = () => {
        lambadaMixImgRef.current = mix;
        const cut = getTransparentCutout(mix, 'flood-product');
        if (alive && cut) setLambadaMixCutoutUrl(cut.dataUrl);
      };
      mix.src = assetUrl('assets/aistudio/images_8d3265df.jpg');

      return () => {
        alive = false;
      };
    }, []);

    useEffect(() => {
      if (!overlay.sponsorLogoUrl) {
        sponsorLogoImgRef.current = null;
        setSponsorCutoutUrl(null);
        anchorARef.current?.setSponsorLogoImage(null);
        anchorBRef.current?.setSponsorLogoImage(null);
        return;
      }
      let alive = true;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        sponsorLogoImgRef.current = img;
        anchorARef.current?.setSponsorLogoImage(img);
        anchorBRef.current?.setSponsorLogoImage(img);
      };
      img.src = overlay.sponsorLogoUrl;

      loadCutoutDataUrl(overlay.sponsorLogoUrl, 'chroma-logo').then((url) => {
        if (alive) setSponsorCutoutUrl(url);
      });
      return () => {
        alive = false;
      };
    }, [overlay.sponsorLogoUrl]);

    const stateRef = useRef({
      activeSpeaker,
      activeSpeakerSlot,
      isMouthSpeaking,
      allowHeldProps,
      speechProgress01,
      activeTimeline,
      overlay,
      activeBreak,
      show,
      activeSetId,
      lang,
      cameraShot,
      cameraMotion,
      customCameraPose,
      activeGraphicCue,
      dialogueCaption,
      hideLowerThirdDuringCaptions,
      customOutroTitle,
      exportQuality,
      comparisonMode,
      comparisonActiveSpeaker,
      comparisonProgress01,
      comparisonTimeline,
      performanceState,
      presenterDrivenMotion,
    });
    stateRef.current = {
      activeSpeaker,
      activeSpeakerSlot,
      isMouthSpeaking,
      allowHeldProps,
      speechProgress01,
      activeTimeline,
      overlay,
      activeBreak,
      show,
      activeSetId,
      lang,
      cameraShot,
      cameraMotion,
      customCameraPose,
      activeGraphicCue,
      dialogueCaption,
      hideLowerThirdDuringCaptions,
      customOutroTitle,
      exportQuality,
      comparisonMode,
      comparisonActiveSpeaker,
      comparisonProgress01,
      comparisonTimeline,
      performanceState,
      presenterDrivenMotion,
    };

    const studioRef = useRef<BroadcastStudioRig | null>(null);
    const comparisonStageRef = useRef<CharacterComparisonStage | null>(null);
    const anchorARef = useRef<StudioAnchorController | null>(null);
    const anchorBRef = useRef<StudioAnchorController | null>(null);
    const anchorCRef = useRef<StudioAnchorController | null>(null);
    const anchorAPersonaIdRef = useRef<string | null>(null);
    const anchorBPersonaIdRef = useRef<string | null>(null);
    const anchorCPersonaIdRef = useRef<string | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const maxAnisoRef = useRef(4);

    // Camera choreography refs
    const camBasePos = useRef(new THREE.Vector3(0, 1.38, 3.08));
    const camBaseLook = useRef(new THREE.Vector3(0, 0.96, 0.12));
    const camBaseFov = useRef(38);
    const camTransitioning = useRef(true);
    const camUserDragging = useRef(false);
    const camMoveSpeed = useRef(6.5);
    const camShotStartedAt = useRef(0);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);

    // MediaRecorder refs
    const recorderRef = useRef<MediaRecorder | null>(null);
    const recordCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const recordIntervalRef = useRef<number | null>(null);
    const recordChunksRef = useRef<Blob[]>([]);
    const recordStreamRef = useRef<MediaStream | null>(null);
    const micStreamRef = useRef<MediaStream | null>(null);
    const recordStartTimeRef = useRef<number>(0);

    const applyShot = (
      shotId: CameraShotId,
      motion: CameraMotionId,
      setId: ActiveStudioSetId = stateRef.current.activeSetId,
      overridePose: CustomCameraPose | null = stateRef.current.customCameraPose ?? null,
    ) => {
      const preset = overridePose ?? getCameraShotForSet(shotId, setId);
      camBasePos.current.set(...preset.position);
      camBaseLook.current.set(...preset.target);
      camBaseFov.current = preset.fov;
      camShotStartedAt.current = performance.now();
      camUserDragging.current = false;

      if (motion === 'cut' && cameraRef.current && controlsRef.current) {
        cameraRef.current.position.copy(camBasePos.current);
        controlsRef.current.target.copy(camBaseLook.current);
        cameraRef.current.fov = camBaseFov.current;
        cameraRef.current.updateProjectionMatrix();
        controlsRef.current.update();
        camTransitioning.current = false;
      } else {
        camMoveSpeed.current = motion === 'whipPan' ? 14.0 : 5.8;
        camTransitioning.current = true;
      }
    };

    useImperativeHandle(ref, () => ({
      resetCamera() {
        applyShot(cameraShot, 'smooth', stateRef.current.activeSetId, null);
      },
      getCurrentCameraPose() {
        const cam = cameraRef.current;
        const ctrl = controlsRef.current;
        if (!cam || !ctrl) return null;
        return {
          position: [
            Number(cam.position.x.toFixed(3)),
            Number(cam.position.y.toFixed(3)),
            Number(cam.position.z.toFixed(3)),
          ],
          target: [
            Number(ctrl.target.x.toFixed(3)),
            Number(ctrl.target.y.toFixed(3)),
            Number(ctrl.target.z.toFixed(3)),
          ],
          fov: Number(cam.fov.toFixed(1)),
        };
      },
      captureSnapshot(options) {
        const renderer = rendererRef.current;
        const scene = sceneRef.current;
        const camera = cameraRef.current;
        if (!renderer || !scene || !camera) return null;
        renderer.render(scene, camera);
        const gl = renderer.domElement;
        const snapCanvas = document.createElement('canvas');
        snapCanvas.width = 1280;
        snapCanvas.height = 720;
        const ctx = snapCanvas.getContext('2d');
        if (!ctx) return null;
        ctx.fillStyle = '#060c14';
        ctx.fillRect(0, 0, snapCanvas.width, snapCanvas.height);

        const srcRatio = gl.width / Math.max(1, gl.height);
        const dstRatio = snapCanvas.width / snapCanvas.height;
        let dw = snapCanvas.width;
        let dh = snapCanvas.height;
        let dx = 0;
        let dy = 0;
        if (srcRatio > dstRatio) {
          dw = snapCanvas.height * srcRatio;
          dx = (snapCanvas.width - dw) / 2;
        } else {
          dh = snapCanvas.width / srcRatio;
          dy = (snapCanvas.height - dh) / 2;
        }
        ctx.drawImage(gl, dx, dy, dw, dh);
        if (options?.includeHud !== false && !stateRef.current.comparisonMode) {
          drawBroadcastHudOnCanvas(
            ctx,
            snapCanvas.width,
            snapCanvas.height,
            stateRef.current.overlay,
            stateRef.current.show,
            2.0,
            stateRef.current.lang,
            sponsorLogoImgRef.current,
            lambadaX5ImgRef.current,
          );
        }
        return snapCanvas.toDataURL('image/png');
      },
      async runAudioMuxBenchmark() {
        const glCanvas = rendererRef.current?.domElement;
        if (!glCanvas || typeof MediaRecorder === 'undefined') return null;

        broadcastAudio.unlockSpeech();
        const benchCanvas = document.createElement('canvas');
        benchCanvas.width = 640;
        benchCanvas.height = 360;
        const bCtx = benchCanvas.getContext('2d');
        if (!bCtx) return null;

        const stream = benchCanvas.captureStream(24);
        const audioTracks = broadcastAudio.getRecordAudioTracks();
        audioTracks.forEach((t) => stream.addTrack(t.clone()));

        const mimeCandidates = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp8',
          'video/webm',
        ];
        const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
        const chunks: Blob[] = [];
        const recorder = new MediaRecorder(
          stream,
          chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 1_500_000 } : undefined,
        );
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };

        const muxRes = broadcastAudio.playMuxTestSequence();
        const drawTimer = window.setInterval(() => {
          const gl = rendererRef.current?.domElement;
          if (!gl) return;
          bCtx.drawImage(gl, 0, 0, benchCanvas.width, benchCanvas.height);
        }, 42);

        return new Promise<AudioMuxBenchmarkResult | null>((resolve) => {
          recorder.onstop = () => {
            window.clearInterval(drawTimer);
            const finalMime = recorder.mimeType || chosenMime || 'video/webm';
            const blob = new Blob(chunks, { type: finalMime });
            const blobUrl = URL.createObjectURL(blob);
            const vTracks = stream.getVideoTracks().length;
            const aTracks = stream.getAudioTracks().length;
            stream.getTracks().forEach((t) => t.stop());
            resolve({
              blobUrl,
              sizeKb: Math.round((blob.size / 1024) * 10) / 10,
              mimeType: finalMime,
              videoTracks: vTracks,
              audioTracks: aTracks,
              sampleRate: muxRes.sampleRate,
              durationSec: 3.6,
            });
          };
          recorder.start(250);
          window.setTimeout(() => {
            if (recorder.state !== 'inactive') recorder.stop();
          }, 3600);
        });
      },
      async startRecording(withMicAudio = false, recOptions?: StartRecordingOptions) {
        const glCanvas = rendererRef.current?.domElement;
        if (!glCanvas || recorderRef.current) return false;
        if (typeof MediaRecorder === 'undefined') {
          onRecordingError(
            lang === 'ar'
              ? 'تسجيل الفيديو غير مدعوم في هذا المتصفح.'
              : 'Video recording is not supported in this browser.',
          );
          return false;
        }
        try {
          broadcastAudio.ensureContext();

          const quality = stateRef.current.exportQuality ?? '720p';
          const recCanvas = document.createElement('canvas');
          recCanvas.width = quality === '1080p' ? 1920 : 1280;
          recCanvas.height = quality === '1080p' ? 1080 : 720;
          recordCanvasRef.current = recCanvas;
          const rCtx = recCanvas.getContext('2d')!;

          const stream = recCanvas.captureStream(30);
          recordStreamRef.current = stream;

          // Route broadcast Web Audio master bus (stings + AudioStudio music beds/ducking/SFX) into recorded video
          const audioTracks = broadcastAudio.getRecordAudioTracks();
          audioTracks.forEach((track) => stream.addTrack(track.clone()));

          if (withMicAudio && navigator.mediaDevices?.getUserMedia) {
            try {
              const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
              micStreamRef.current = mic;
              mic.getAudioTracks().forEach((t) => stream.addTrack(t));
            } catch {
              // Proceed cleanly with studio Web Audio mix even if mic permission denied
            }
          }

          const mimeCandidates = [
            'video/webm;codecs=vp9,opus',
            'video/webm;codecs=vp8,opus',
            'video/webm;codecs=vp9',
            'video/webm;codecs=vp8',
            'video/webm',
          ];
          const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
          const recorder = new MediaRecorder(
            stream,
            chosenMime ? { mimeType: chosenMime, videoBitsPerSecond: 3_800_000 } : undefined,
          );
          recordChunksRef.current = [];
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) recordChunksRef.current.push(ev.data);
          };
          recorder.onstop = () => {
            const finalMime = recorder.mimeType || chosenMime || 'video/webm';
            const blob = new Blob(recordChunksRef.current, { type: finalMime });
            const actualDurSec = Math.max(1, (performance.now() - recordStartTimeRef.current) / 1000);

            if (recOptions?.onRecordedBlob) {
              try {
                recOptions.onRecordedBlob(blob, finalMime, actualDurSec);
              } catch {
                // ignore storage callback error
              }
            }

            if (!recOptions?.suppressAutoDownload) {
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
              a.href = url;
              const prefix = recOptions?.filenamePrefix || `NOUB-Studio-${stateRef.current.show.id}`;
              a.download = `${prefix}-${stamp}.webm`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(() => URL.revokeObjectURL(url), 4000);
            }

            recordChunksRef.current = [];
            recordStreamRef.current?.getTracks().forEach((t) => t.stop());
            recordStreamRef.current = null;
            micStreamRef.current?.getTracks().forEach((t) => t.stop());
            micStreamRef.current = null;
            if (recordIntervalRef.current !== null) {
              window.clearInterval(recordIntervalRef.current);
              recordIntervalRef.current = null;
            }
            recordCanvasRef.current = null;
            recorderRef.current = null;
            onRecordingChange(false);
          };

          recordStartTimeRef.current = performance.now();
          recorder.start(1000);
          recorderRef.current = recorder;
          onRecordingChange(true);
          onRecordingTick(0);

          recordIntervalRef.current = window.setInterval(() => {
            const gl = rendererRef.current?.domElement;
            if (!gl || !recordCanvasRef.current) return;
            const elapsed = (performance.now() - recordStartTimeRef.current) / 1000;
            onRecordingTick(Math.floor(elapsed));
            rCtx.fillStyle = '#060c14';
            rCtx.fillRect(0, 0, recCanvas.width, recCanvas.height);

            const srcRatio = gl.width / Math.max(1, gl.height);
            const dstRatio = recCanvas.width / recCanvas.height;
            let dw = recCanvas.width;
            let dh = recCanvas.height;
            let dx = 0;
            let dy = 0;
            if (srcRatio > dstRatio) {
              dw = recCanvas.height * srcRatio;
              dx = (recCanvas.width - dw) / 2;
            } else {
              dh = recCanvas.width / srcRatio;
              dy = (recCanvas.height - dh) / 2;
            }
            rCtx.drawImage(gl, dx, dy, dw, dh);
            drawBroadcastHudOnCanvas(
              rCtx,
              recCanvas.width,
              recCanvas.height,
              stateRef.current.overlay,
              stateRef.current.show,
              elapsed,
              stateRef.current.lang,
              sponsorLogoImgRef.current,
              lambadaX5ImgRef.current,
              stateRef.current.activeGraphicCue,
              stateRef.current.dialogueCaption,
              stateRef.current.hideLowerThirdDuringCaptions,
            );
            if (stateRef.current.activeBreak && stateRef.current.activeBreak.type !== 'none') {
              drawBreakOverlayOnCanvas(
                rCtx,
                recCanvas.width,
                recCanvas.height,
                stateRef.current.activeBreak,
                stateRef.current.lang,
                sponsorLogoImgRef.current,
                lambadaX5ImgRef.current,
                lambadaMixImgRef.current,
                stateRef.current.customOutroTitle,
              );
            }
          }, 33);

          return true;
        } catch (err) {
          onRecordingError(
            lang === 'ar'
              ? `تعذر بدء التسجيل: ${err instanceof Error ? err.message : 'خطأ غير معروف'}`
              : `Could not start recording: ${err instanceof Error ? err.message : 'Unknown error'}`,
          );
          return false;
        }
      },
      stopRecording() {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      },
    }));

    // Mount Three.js broadcast studio once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#060d18');
      scene.fog = new THREE.Fog('#060d18', 7.5, 16);
      sceneRef.current = scene;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
      camera.position.set(0, 1.38, 3.08);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      rendererRef.current = renderer;
      container.appendChild(renderer.domElement);

      const gl = renderer.getContext();
      const dbgExt = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuStr = dbgExt ? String(gl.getParameter(dbgExt.UNMASKED_RENDERER_WEBGL)) : '';
      const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(gpuStr);
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      maxAnisoRef.current = maxAniso;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = buildStudioEnvironmentScene();
      const envRT = pmrem.fromScene(envScene, 0.04);
      scene.environment = envRT.texture;
      envScene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          ((o as THREE.Mesh).material as THREE.Material).dispose();
          (o as THREE.Mesh).geometry.dispose();
        }
      });
      pmrem.dispose();

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.target.set(0, 0.96, 0.12);
      controls.minDistance = 0.95;
      controls.maxDistance = 6.8;
      controls.minPolarAngle = Math.PI * 0.24;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.minAzimuthAngle = -Math.PI * 0.44;
      controls.maxAzimuthAngle = Math.PI * 0.44;
      controls.enablePan = false;
      controls.addEventListener('start', () => {
        camTransitioning.current = false;
        camUserDragging.current = true;
      });
      controlsRef.current = controls;

      const studio = buildBroadcastStudio(stateRef.current.show, maxAniso, stateRef.current.lang);
      studioRef.current = studio;
      scene.add(studio.root);

      const handleResize = () => {
        if (!container) return;
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      const ro = new ResizeObserver(handleResize);
      ro.observe(container);

      const _desiredPos = new THREE.Vector3();
      const _dir = new THREE.Vector3();

      let disposed = false;
      let rafId = 0;
      let timerId: number | null = null;
      const startMs = performance.now();
      let lastMs = startMs;
      let lastTickerUpdate = 0;

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
        lastMs = now;
        const elapsed = (now - startMs) / 1000;

        const st = stateRef.current;

        // Dynamic camera choreography supporting zoomIn, zoomOut, whipPan, orbitSlow, smooth & cut
        if (!camUserDragging.current) {
          const motion = st.cameraMotion;
          const motionPhase =
            st.activeSpeaker !== null
              ? st.speechProgress01
              : Math.min(1, (now - camShotStartedAt.current) / 4800);

          _desiredPos.copy(camBasePos.current);
          let desiredFov = camBaseFov.current;

          if (motion === 'zoomIn') {
            _dir.copy(camBasePos.current).sub(camBaseLook.current);
            _desiredPos.copy(camBaseLook.current).addScaledVector(_dir, 1.0 - motionPhase * 0.22);
            desiredFov = Math.max(24, camBaseFov.current - motionPhase * 4.5);
          } else if (motion === 'zoomOut') {
            _dir.copy(camBasePos.current).sub(camBaseLook.current);
            _desiredPos.copy(camBaseLook.current).addScaledVector(_dir, 0.86 + motionPhase * 0.24);
            desiredFov = Math.min(48, camBaseFov.current + motionPhase * 3.5);
          } else if (motion === 'orbitSlow') {
            _dir.copy(camBasePos.current).sub(camBaseLook.current);
            const angle = Math.sin(elapsed * 0.34) * 0.16;
            const c = Math.cos(angle);
            const s = Math.sin(angle);
            const rx = _dir.x * c - _dir.z * s;
            const rz = _dir.x * s + _dir.z * c;
            _dir.x = rx;
            _dir.z = rz;
            _desiredPos.copy(camBaseLook.current).add(_dir);
          }

          const hasContinuousMove =
            motion === 'zoomIn' || motion === 'zoomOut' || motion === 'orbitSlow';

          if (camTransitioning.current || hasContinuousMove) {
            const lerpAlpha = Math.min(1, dt * (hasContinuousMove ? 3.4 : camMoveSpeed.current));
            camera.position.lerp(_desiredPos, lerpAlpha);
            controls.target.lerp(camBaseLook.current, lerpAlpha);
            if (Math.abs(camera.fov - desiredFov) > 0.04) {
              camera.fov += (desiredFov - camera.fov) * lerpAlpha;
              camera.updateProjectionMatrix();
            }
            if (!hasContinuousMove && camera.position.distanceTo(_desiredPos) < 0.008) {
              camTransitioning.current = false;
            }
          }
        }

        controls.update();
        if (st.comparisonMode && comparisonStageRef.current) {
          comparisonStageRef.current.update(dt, elapsed, {
            activeSpeaker: st.comparisonActiveSpeaker,
            timeline: st.comparisonTimeline,
            progress01: st.comparisonProgress01,
          });
        } else {
          studio.update(dt, elapsed);

          const curSpeaker = st.activeSpeakerSlot ?? st.activeSpeaker;
          const allowProps = st.allowHeldProps !== false;
          const isVocalizing = st.isMouthSpeaking === true;
          const realAudioRms = voiceSynthesisService.getVoiceRmsAmplitude();

          anchorARef.current?.update(dt, elapsed, {
            isSpeaking: curSpeaker === 'A' && isVocalizing,
            partnerSpeaking: (curSpeaker === 'B' || curSpeaker === 'C') && isVocalizing,
            timeline: curSpeaker === 'A' && isVocalizing ? st.activeTimeline : null,
            progress01: curSpeaker === 'A' ? st.speechProgress01 : 0,
            lookAtPartnerYaw: 1,
            presenterDrivenMotion: st.presenterDrivenMotion,
            performanceState: st.performanceState,
            allowHeldProps: allowProps,
            audioAmpBoost: curSpeaker === 'A' && isVocalizing ? realAudioRms : 0,
          });
          anchorBRef.current?.update(dt, elapsed, {
            isSpeaking: curSpeaker === 'B' && isVocalizing,
            partnerSpeaking: (curSpeaker === 'A' || curSpeaker === 'C') && isVocalizing,
            timeline: curSpeaker === 'B' && isVocalizing ? st.activeTimeline : null,
            progress01: curSpeaker === 'B' ? st.speechProgress01 : 0,
            lookAtPartnerYaw: -1,
            presenterDrivenMotion: st.presenterDrivenMotion,
            performanceState: st.performanceState,
            allowHeldProps: allowProps,
            audioAmpBoost: curSpeaker === 'B' && isVocalizing ? realAudioRms : 0,
          });
          anchorCRef.current?.update(dt, elapsed, {
            isSpeaking: curSpeaker === 'C' && isVocalizing,
            partnerSpeaking: (curSpeaker === 'A' || curSpeaker === 'B') && isVocalizing,
            timeline: curSpeaker === 'C' && isVocalizing ? st.activeTimeline : null,
            progress01: curSpeaker === 'C' ? st.speechProgress01 : 0,
            lookAtPartnerYaw: -1,
            presenterDrivenMotion: st.presenterDrivenMotion,
            performanceState: st.performanceState,
            allowHeldProps: allowProps,
            audioAmpBoost: curSpeaker === 'C' && isVocalizing ? realAudioRms : 0,
          });
        }

        renderer.render(scene, camera);

        if ((st.overlay.showTicker || st.overlay.showSponsor) && now - lastTickerUpdate > 40) {
          lastTickerUpdate = now;
          setTickerOffsetSec(elapsed);
        }

        if (isSoftwareGl) {
          timerId = window.setTimeout(() => {
            rafId = requestAnimationFrame(tick);
          }, 120);
        } else {
          rafId = requestAnimationFrame(tick);
        }
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        if (timerId !== null) window.clearTimeout(timerId);
        ro.disconnect();
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
        if (recordIntervalRef.current !== null) {
          window.clearInterval(recordIntervalRef.current);
        }
        anchorARef.current?.dispose();
        anchorBRef.current?.dispose();
        anchorCRef.current?.dispose();
        anchorARef.current = null;
        anchorBRef.current = null;
        anchorCRef.current = null;
        comparisonStageRef.current?.dispose();
        comparisonStageRef.current = null;
        studio.dispose();
        controls.dispose();
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Switch among the 5 classic sets + Concept A/C previews cleanly + reposition anchors
    useEffect(() => {
      studioRef.current?.applyShowTheme(show, lang, activeSetId);
      studioRef.current?.setThirdSeatActive(Boolean(slotC));

      const seatModeForRig = activeSetId === 'talk_lounge' ? 'talk_lounge' : show.layoutId;
      anchorARef.current?.setSeatMode(seatModeForRig);
      anchorBRef.current?.setSeatMode(seatModeForRig);
      anchorCRef.current?.setSeatMode(seatModeForRig);

      const seats = getStudioAnchorPlacements(activeSetId);
      if (anchorARef.current) {
        anchorARef.current.root.position.set(...seats.A.position);
        anchorARef.current.root.rotation.y = seats.A.rotationY;
      }
      if (anchorBRef.current) {
        anchorBRef.current.root.position.set(...seats.B.position);
        anchorBRef.current.root.rotation.y = seats.B.rotationY;
      }
      if (anchorCRef.current) {
        anchorCRef.current.root.position.set(...seats.C.position);
        anchorCRef.current.root.rotation.y = seats.C.rotationY;
      }

      if (sceneRef.current && !comparisonMode) {
        const isDaylightSet = activeSetId === 'daylight_loft' || activeSetId === 'brand_demo_stage';
        const isExtendedSet = activeSetId === 'extended_stage';
        const bgHex =
          activeSetId === 'daylight_loft'
            ? '#D6CCB9'
            : activeSetId === 'brand_demo_stage'
              ? '#DDE6F0'
              : isExtendedSet
                ? '#0D1928'
                : '#060d18';
        (sceneRef.current.background as THREE.Color).set(bgHex);
        if (sceneRef.current.fog instanceof THREE.Fog) {
          sceneRef.current.fog.color.set(bgHex);
          sceneRef.current.fog.near = isDaylightSet || isExtendedSet ? 10.5 : 7.5;
          sceneRef.current.fog.far = isDaylightSet || isExtendedSet ? 26.0 : 16.0;
        }
      }

      if (!comparisonMode) {
        applyShot(cameraShot, 'smooth', activeSetId);
      }
    }, [show, lang, activeSetId, comparisonMode]);

    // Sync Smart Modular Decor & Swaps live
    useEffect(() => {
      studioRef.current?.applyDecorState(decorState);
    }, [decorState, show, activeSetId]);

    // Isolated Reversible 3-Character Comparison Stage Scene (Step 3)
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (!comparisonMode) {
        comparisonStageRef.current?.dispose();
        comparisonStageRef.current = null;
        if (studioRef.current) studioRef.current.root.visible = true;
        if (anchorARef.current) anchorARef.current.root.visible = true;
        if (anchorBRef.current) anchorBRef.current.root.visible = true;
        if (anchorCRef.current) anchorCRef.current.root.visible = Boolean(slotC);
        setLoadingComparison(false);
        return;
      }

      if (studioRef.current) studioRef.current.root.visible = false;
      if (anchorARef.current) anchorARef.current.root.visible = false;
      if (anchorBRef.current) anchorBRef.current.root.visible = false;
      if (anchorCRef.current) anchorCRef.current.root.visible = false;

      (scene.background as THREE.Color).set('#DCE3EC');
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.set('#DCE3EC');
        scene.fog.near = 11.5;
        scene.fog.far = 26;
      }

      let cancelled = false;
      setLoadingComparison(true);
      createCharacterComparisonStage(maxAnisoRef.current, lang)
        .then((stage) => {
          if (cancelled || !sceneRef.current) {
            stage.dispose();
            return;
          }
          comparisonStageRef.current?.dispose();
          comparisonStageRef.current = stage;
          sceneRef.current.add(stage.root);
          const preset = getComparisonCameraPreset(comparisonFocus);
          camBasePos.current.set(...preset.position);
          camBaseLook.current.set(...preset.target);
          camBaseFov.current = preset.fov;
          camMoveSpeed.current = 7.5;
          camUserDragging.current = false;
          camTransitioning.current = true;
          setLoadingComparison(false);
        })
        .catch((err) => {
          console.error('Failed to initialize character comparison stage:', err);
          setLoadingComparison(false);
        });

      return () => {
        cancelled = true;
      };
    }, [comparisonMode, lang]);

    // Sync Comparison Stage Camera Focus
    useEffect(() => {
      if (!comparisonMode) return;
      const preset = getComparisonCameraPreset(comparisonFocus);
      camBasePos.current.set(...preset.position);
      camBaseLook.current.set(...preset.target);
      camBaseFov.current = preset.fov;
      camMoveSpeed.current = 7.5;
      camUserDragging.current = false;
      camTransitioning.current = true;
    }, [comparisonMode, comparisonFocus]);

    // Sync 4B Sponsor 3D Side-Totem Display live
    useEffect(() => {
      studioRef.current?.updateSponsorScreen({
        visible: overlay.showSponsor,
        accentHex: show.accentHex,
        label: lang === 'ar' ? overlay.sponsorLabelAr : overlay.sponsorLabelEn,
        tagline: lang === 'ar' ? overlay.sponsorTaglineAr : overlay.sponsorTaglineEn,
        logoUrl: overlay.sponsorLogoUrl,
      });
    }, [
      overlay.showSponsor,
      overlay.sponsorLabelAr,
      overlay.sponsorLabelEn,
      overlay.sponsorTaglineAr,
      overlay.sponsorTaglineEn,
      overlay.sponsorLogoUrl,
      show.accentHex,
      lang,
    ]);

    // Sync live Character DNA profiles into anchors
    useEffect(() => {
      if (characterDnaA) anchorARef.current?.setCharacterDna(characterDnaA);
    }, [characterDnaA]);

    useEffect(() => {
      if (characterDnaB) anchorBRef.current?.setCharacterDna(characterDnaB);
    }, [characterDnaB]);

    // Trigger choreographed Director Camera Shot switch (or custom pose override)
    useEffect(() => {
      if (comparisonMode) return;
      applyShot(cameraShot, cameraMotion, activeSetId, customCameraPose);
    }, [cameraShot, cameraMotion, cameraCutTick, activeSetId, comparisonMode, customCameraPose]);

    // Load / hot-swap genuine Rocketbox Anchor A model
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      const persona = getAnchorPersona(slotA.personaId);
      if (anchorARef.current && anchorAPersonaIdRef.current === persona.id) {
        anchorARef.current.setSmileLevel(slotA.smileLevel);
        return;
      }

      let cancelled = false;
      setLoadingA(true);
      createStudioAnchor(persona, maxAnisoRef.current, {
        smileLevel: slotA.smileLevel,
        layoutId: stateRef.current.show.layoutId,
      })
        .then((ctrl) => {
          if (cancelled || !sceneRef.current) {
            ctrl.dispose();
            return;
          }
          anchorARef.current?.dispose();
          const seats = getStudioAnchorPlacements(stateRef.current.activeSetId);
          ctrl.root.position.set(...seats.A.position);
          ctrl.root.rotation.y = seats.A.rotationY;
          ctrl.root.visible = !stateRef.current.comparisonMode;
          sceneRef.current.add(ctrl.root);
          anchorARef.current = ctrl;
          anchorAPersonaIdRef.current = persona.id;
          if (sponsorLogoImgRef.current) {
            ctrl.setSponsorLogoImage(sponsorLogoImgRef.current);
          }
          setLoadingA(false);
        })
        .catch((err) => {
          console.error('Failed to load Anchor A:', err);
          setLoadingA(false);
        });

      return () => {
        cancelled = true;
      };
    }, [slotA.personaId]);

    useEffect(() => {
      anchorARef.current?.setSmileLevel(slotA.smileLevel);
    }, [slotA.smileLevel]);

    // Load / hot-swap genuine Rocketbox Anchor B model
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      const persona = getAnchorPersona(slotB.personaId);
      if (anchorBRef.current && anchorBPersonaIdRef.current === persona.id) {
        anchorBRef.current.setSmileLevel(slotB.smileLevel);
        return;
      }

      let cancelled = false;
      setLoadingB(true);
      createStudioAnchor(persona, maxAnisoRef.current, {
        smileLevel: slotB.smileLevel,
        layoutId: stateRef.current.show.layoutId,
      })
        .then((ctrl) => {
          if (cancelled || !sceneRef.current) {
            ctrl.dispose();
            return;
          }
          anchorBRef.current?.dispose();
          const seats = getStudioAnchorPlacements(stateRef.current.activeSetId);
          ctrl.root.position.set(...seats.B.position);
          ctrl.root.rotation.y = seats.B.rotationY;
          ctrl.root.visible = !stateRef.current.comparisonMode;
          sceneRef.current.add(ctrl.root);
          anchorBRef.current = ctrl;
          anchorBPersonaIdRef.current = persona.id;
          if (sponsorLogoImgRef.current) {
            ctrl.setSponsorLogoImage(sponsorLogoImgRef.current);
          }
          setLoadingB(false);
        })
        .catch((err) => {
          console.error('Failed to load Anchor B:', err);
          setLoadingB(false);
        });

      return () => {
        cancelled = true;
      };
    }, [slotB.personaId]);

    useEffect(() => {
      anchorBRef.current?.setSmileLevel(slotB.smileLevel);
    }, [slotB.smileLevel]);

    // Optional 3rd Presenter Anchor C (used cleanly for 3-host broadcast panel demos)
    useEffect(() => {
      const scene = sceneRef.current;
      studioRef.current?.setThirdSeatActive(Boolean(slotC));
      if (!scene) return;

      if (!slotC?.personaId) {
        anchorCRef.current?.dispose();
        anchorCRef.current = null;
        anchorCPersonaIdRef.current = null;
        return;
      }

      const persona = getAnchorPersona(slotC.personaId);
      if (anchorCRef.current && anchorCPersonaIdRef.current === persona.id) {
        anchorCRef.current.setSmileLevel(slotC.smileLevel);
        anchorCRef.current.root.visible = !stateRef.current.comparisonMode;
        return;
      }

      let cancelled = false;
      createStudioAnchor(persona, maxAnisoRef.current, {
        smileLevel: slotC.smileLevel,
        layoutId: stateRef.current.show.layoutId,
      })
        .then((ctrl) => {
          if (cancelled || !sceneRef.current) {
            ctrl.dispose();
            return;
          }
          anchorCRef.current?.dispose();
          const seats = getStudioAnchorPlacements(stateRef.current.activeSetId);
          ctrl.root.position.set(...seats.C.position);
          ctrl.root.rotation.y = seats.C.rotationY;
          ctrl.root.visible = !stateRef.current.comparisonMode;
          sceneRef.current.add(ctrl.root);
          anchorCRef.current = ctrl;
          anchorCPersonaIdRef.current = persona.id;
          if (sponsorLogoImgRef.current) {
            ctrl.setSponsorLogoImage(sponsorLogoImgRef.current);
          }
        })
        .catch((err) => {
          console.error('Failed to load Anchor C:', err);
        });

      return () => {
        cancelled = true;
      };
    }, [slotC?.personaId, slotC?.smileLevel, activeSetId]);

    const loadingAnchors = loadingA || loadingB;
    const sponsorLabel = lang === 'ar' ? overlay.sponsorLabelAr : overlay.sponsorLabelEn;
    const sponsorTagline = lang === 'ar' ? overlay.sponsorTaglineAr : overlay.sponsorTaglineEn;
    const activeSponsorKind = resolveActiveSponsorKind(overlay, tickerOffsetSec);
    const isLambadaHud = activeSponsorKind === 'lambada';
    const hasHeadlineBanner =
      overlay.showLowerThird && Boolean(overlay.lowerThirdTitle || overlay.lowerThirdSubtitle);
    const hasActiveCaption = Boolean(dialogueCaption && dialogueCaption.text.trim());
    const suppressLowerThird = hideLowerThirdDuringCaptions && hasActiveCaption;

    return (
      <div className="relative w-full h-full overflow-hidden bg-[#060d18]">
        <div ref={mountRef} className="w-full h-full" />

        {/* Non-destructive 9:16 Vertical Reels Safe Zone Guide */}
        {reelsSafeGuide && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <div
              className="relative h-full border-x-2 border-dashed border-amber-400/85 shadow-[0_0_0_9999px_rgba(3,7,18,0.52)]"
              style={{ aspectRatio: '9 / 16', maxWidth: '100%' }}
            >
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 bg-amber-400 text-slate-950 text-[10px] font-black tracking-wide whitespace-nowrap rounded-sm shadow">
                {lang === 'ar' ? 'إطار ريلز / شورتس 9:16' : '9:16 REELS SAFE ZONE'}
              </div>
            </div>
          </div>
        )}

        {(loadingAnchors || loadingComparison) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#060d18]/75 z-30">
            <div className="text-center">
              <div className="text-lg font-extrabold tracking-widest text-amber-400">NOUB Studio</div>
              <div className="text-xs text-slate-300 mt-1">
                {loadingComparison
                  ? lang === 'ar'
                    ? 'جارٍ تجهيز مختبر مقارنة الشخصيات الثلاث...'
                    : 'Preparing 3-candidate character comparison stage...'
                  : lang === 'ar'
                    ? 'جارٍ تجهيز الاستوديو والمذيعين...'
                    : 'Preparing broadcast studio & anchors...'}
              </div>
            </div>
          </div>
        )}

        {/* Comparison Mode Non-Destructive Header Pill */}
        {comparisonMode && (
          <div className="pointer-events-none fixed top-3.5 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-xl bg-[#071120]/90 border border-sky-400/70 text-xs font-extrabold text-sky-100 shadow-2xl">
            {lang === 'ar'
              ? 'مختبر مقارنة الشخصيات (3 نماذج تحت إضاءة وزاوية موحدة)'
              : 'Character Evaluation Stage (3 Candidates · Matched Lighting & Framing)'}
          </div>
        )}

        {/* Broadcast Channel Bug (top-start away from right rail) */}
        {!comparisonMode && overlay.showChannelBug && (
          <div
            className="pointer-events-none absolute top-3.5 z-10 flex items-center gap-2"
            style={{ [lang === 'ar' ? 'right' : 'left']: '64px' }}
          >
            <div
              className="px-3.5 py-1 bg-[#07101d]/92 text-white font-extrabold text-sm tracking-wider border-b-2"
              style={{ borderColor: show.accentHex }}
            >
              NOUB Studio
            </div>
            {overlay.liveBadge && (
              <span className="px-2.5 py-1 text-[11px] font-bold tracking-wider text-white bg-red-600 rounded-sm">
                {lang === 'ar' ? 'مباشر' : 'LIVE'}
              </span>
            )}
          </div>
        )}

        {/* Unified On-Air Bottom Lower-Third Banner + Alternating Sponsor (auto-hidden during captions) */}
        {!comparisonMode && !suppressLowerThird && (hasHeadlineBanner || overlay.showSponsor) && (
          <div
            className="pointer-events-none absolute z-10 max-w-[min(860px,calc(100vw-136px))] transition-all duration-300"
            style={{
              bottom: overlay.showTicker ? '46px' : '16px',
              [lang === 'ar' ? 'right' : 'left']: '64px',
            }}
          >
            <div
              className="bg-[#060d17]/95 shadow-2xl flex items-stretch overflow-hidden"
              style={{
                [lang === 'ar' ? 'borderRight' : 'borderLeft']: `4px solid ${show.accentHex}`,
              }}
            >
              {hasHeadlineBanner && (
                <div className="px-4 py-2.5 min-w-0 flex-1 flex flex-col justify-center">
                  <div className="text-[11px] font-bold tracking-wide truncate" style={{ color: show.accentHex }}>
                    {overlay.lowerThirdSubtitle || (lang === 'ar' ? show.nameAr : show.nameEn)}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-slate-50 leading-snug mt-0.5 line-clamp-2">
                    {overlay.lowerThirdTitle}
                  </div>
                </div>
              )}

              {overlay.showSponsor && (
                <div
                  className={`shrink-0 flex items-center gap-2.5 px-3.5 py-2 transition-colors duration-500 ${
                    hasHeadlineBanner ? 'border-s border-white/15' : ''
                  } bg-[#091526]/85`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center overflow-hidden shrink-0 p-1 border transition-colors duration-500 ${
                      isLambadaHud
                        ? 'bg-purple-950/65 border-amber-400/60'
                        : 'bg-sky-950/65 border-sky-400/55'
                    }`}
                  >
                    {isLambadaHud ? (
                      lambadaX5CutoutUrl ? (
                        <img
                          src={lambadaX5CutoutUrl}
                          alt="Lambada"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <span className="font-black text-amber-300 text-xs">LAM</span>
                      )
                    ) : sponsorCutoutUrl ? (
                      <img
                        src={sponsorCutoutUrl}
                        alt="4B Sponsor"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="font-black text-sky-300 text-sm">4B</span>
                    )}
                  </div>
                  <div className="min-w-0 max-w-[175px] leading-tight">
                    <div
                      className="text-[9px] font-extrabold tracking-wide truncate"
                      style={{ color: isLambadaHud ? '#FBBF24' : '#38BDF8' }}
                    >
                      {isLambadaHud
                        ? lang === 'ar'
                          ? 'برعاية لمبادا · أوشن فودز'
                          : 'SPONSORED BY LAMBADA'
                        : lang === 'ar'
                          ? 'برعاية فور بي 4B'
                          : 'SPONSORED BY 4B'}
                    </div>
                    <div className="text-[11px] font-extrabold text-slate-50 truncate">
                      {isLambadaHud
                        ? lang === 'ar'
                          ? 'لمبادا إكس 5 وميكس'
                          : 'Lambada X5 & Mix'
                        : sponsorLabel}
                    </div>
                    <div className="text-[9px] font-semibold text-slate-300 truncate">
                      {isLambadaHud
                        ? lang === 'ar'
                          ? 'طعم الويفر والشوكولاتة الأصلي'
                          : 'Original Wafer & Chocolate'
                        : sponsorTagline}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Scrolling Broadcast News Ticker */}
        {!comparisonMode && overlay.showTicker && overlay.tickerText && (
          <div
            className="pointer-events-none absolute bottom-0 inset-x-0 h-8 bg-[#07101d]/95 z-10 overflow-hidden flex items-center"
            style={{ borderTop: `2px solid ${show.accentHex}` }}
          >
            <div
              className="whitespace-nowrap text-xs font-semibold text-slate-100 px-6"
              style={{
                transform: `translateX(${
                  lang === 'ar'
                    ? `${((tickerOffsetSec * 48) % 900) - 300}px`
                    : `${-((tickerOffsetSec * 48) % 900) + 120}px`
                })`,
              }}
            >
              {overlay.tickerText} &nbsp;&nbsp;•&nbsp;&nbsp; {overlay.tickerText} &nbsp;&nbsp;•&nbsp;&nbsp;{' '}
              {overlay.tickerText}
            </div>
          </div>
        )}

        {/* Synchronized Dialogue Caption Bar (matches WebM baked captions) */}
        {!comparisonMode && hasActiveCaption && dialogueCaption && (
          <div
            className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-15 w-[min(780px,calc(100vw-160px))] rounded-lg bg-[#040a14]/92 border px-4 py-2 text-center shadow-2xl transition-all duration-200"
            style={{
              bottom: overlay.showTicker
                ? !suppressLowerThird && (hasHeadlineBanner || overlay.showSponsor)
                  ? '146px'
                  : '44px'
                : !suppressLowerThird && (hasHeadlineBanner || overlay.showSponsor)
                  ? '118px'
                  : '18px',
              borderColor: show.accentHex,
            }}
          >
            <span className="text-xs sm:text-sm font-bold text-slate-50 leading-snug">
              <span style={{ color: show.accentHex }} className="font-extrabold">
                {dialogueCaption.speakerName}:{' '}
              </span>
              {dialogueCaption.text}
            </span>
          </div>
        )}

        {/* Timed Production Graphic Cue Overlay (with multi-point bullets & animated bar charts) */}
        {activeGraphicCue && !comparisonMode && (
          <div
            className={`pointer-events-none absolute z-20 w-[min(390px,calc(100vw-150px))] rounded-xl bg-[#07101d]/94 border-2 px-4 py-3 shadow-2xl ${
              activeGraphicCue.position === 'center_card'
                ? 'left-1/2 -translate-x-1/2 top-20 text-center'
                : activeGraphicCue.position === 'bottom_start'
                  ? `bottom-44 ${lang === 'ar' ? 'right-16' : 'left-16'}`
                  : activeGraphicCue.position === 'top_end'
                    ? `top-16 ${lang === 'ar' ? 'left-16' : 'right-16'}`
                    : `top-16 ${lang === 'ar' ? 'right-16' : 'left-16'}`
            }`}
            style={{ borderColor: activeGraphicCue.accentHex || show.accentHex }}
          >
            {activeGraphicCue.badgeText && (
              <div
                className="text-[11px] font-black tracking-wide mb-0.5"
                style={{ color: activeGraphicCue.accentHex || show.accentHex }}
              >
                {activeGraphicCue.badgeText}
              </div>
            )}
            <div className="text-sm font-extrabold text-white leading-snug">
              {activeGraphicCue.title}
            </div>
            {activeGraphicCue.subtitle && (
              <div className="text-[11px] font-semibold text-slate-300 mt-0.5">
                {activeGraphicCue.subtitle}
              </div>
            )}
            {activeGraphicCue.bullets && activeGraphicCue.bullets.length > 0 && (
              <ul className="mt-2.5 space-y-1.5 border-t border-slate-700/70 pt-2 text-start">
                {activeGraphicCue.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-xs font-bold text-slate-100">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: activeGraphicCue.accentHex || show.accentHex }}
                    />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
            {activeGraphicCue.chartBars && activeGraphicCue.chartBars.length > 0 && (
              <div className="mt-2.5 space-y-2 border-t border-slate-700/70 pt-2.5 text-start">
                {activeGraphicCue.chartBars.map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-100">{bar.label}</span>
                      <span style={{ color: bar.colorHex || activeGraphicCue.accentHex || show.accentHex }}>
                        {bar.valuePct}%
                      </span>
                    </div>
                    <div className="h-2 rounded bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded transition-all duration-700"
                        style={{
                          width: `${Math.max(4, Math.min(100, bar.valuePct))}%`,
                          backgroundColor: bar.colorHex || activeGraphicCue.accentHex || show.accentHex,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Full-Screen Animated Commercial Break / Channel Bumper / Outro Overlay */}
        {activeBreak && activeBreak.type !== 'none' && (() => {
          const p = Math.max(0, Math.min(1, activeBreak.progress01));
          const fade = Math.min(1, p / 0.12, (1 - p) / 0.12);
          const slide = 1 - Math.pow(1 - Math.min(1, p / 0.22), 3);

          if (activeBreak.type === 'channel_ident' || activeBreak.type === 'show_outro') {
            const isOutro = activeBreak.type === 'show_outro';
            return (
              <div
                className="pointer-events-none absolute inset-0 z-35 flex flex-col items-center justify-center bg-gradient-to-br from-[#040b18] via-[#0b2242] to-[#040b18] px-6 text-center"
                style={{ opacity: fade }}
              >
                {isOutro ? (
                  <>
                    <div className="text-xs sm:text-sm font-extrabold tracking-widest text-sky-400 mb-3">
                      {lang === 'ar' ? 'نهاية الحلقة · شكراً لمتابعتكم' : 'END OF BROADCAST · THANK YOU FOR WATCHING'}
                    </div>
                    <div
                      className="text-2xl sm:text-4xl font-black text-white max-w-2xl leading-snug"
                      style={{ transform: `translateY(${Math.round((1 - slide) * 16)}px)` }}
                    >
                      {customOutroTitle || 'NOUB Studio'}
                    </div>
                    <div
                      className="h-1 bg-amber-400 my-5 transition-all"
                      style={{ width: `${Math.round(slide * 280)}px` }}
                    />
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-100">NOUB Studio</div>
                    <div className="text-sm font-semibold text-slate-400 mt-1">
                      Human-led. Intelligence-assisted.
                    </div>
                  </>
                ) : (
                  <>
                    <div
                      className="text-5xl sm:text-7xl font-black tracking-widest text-white drop-shadow-2xl"
                      style={{ transform: `scale(${0.92 + slide * 0.08})` }}
                    >
                      NOUB Studio
                    </div>
                    <div
                      className="h-1.5 rounded-full bg-cyan-400 my-4 transition-all"
                      style={{ width: `${Math.round(slide * 240)}px` }}
                    />
                    <div className="text-lg sm:text-xl font-extrabold text-amber-400 tracking-wide">
                      Human-led. Intelligence-assisted.
                    </div>
                  </>
                )}
              </div>
            );
          }

          if (activeBreak.type === 'ad_4b') {
            return (
              <div
                className="pointer-events-none absolute inset-0 z-35 flex flex-col items-center justify-center px-6 bg-gradient-to-br from-[#06152b] via-[#0e3a7a] to-[#051225] overflow-hidden"
                style={{ opacity: fade }}
              >
                <div className="text-xs sm:text-sm font-bold tracking-widest text-sky-300 mb-4">
                  {lang === 'ar' ? 'فاصل إعلاني · الراعي الرسمي' : 'COMMERCIAL BREAK · OFFICIAL SPONSOR'}
                </div>
                <div
                  className="w-40 h-32 sm:w-52 sm:h-40 rounded-3xl bg-gradient-to-br from-sky-900/90 via-sky-800/80 to-slate-900/95 border-2 border-sky-400/75 shadow-2xl flex items-center justify-center overflow-hidden mb-5 p-3"
                  style={{ transform: `translateY(${Math.round((1 - slide) * 28)}px) scale(${0.92 + slide * 0.08})` }}
                >
                  {sponsorCutoutUrl ? (
                    <img
                      src={sponsorCutoutUrl}
                      alt="4B Official Logo"
                      className="w-full h-full object-contain drop-shadow-xl"
                    />
                  ) : (
                    <span className="text-5xl font-black text-sky-200">4B</span>
                  )}
                </div>
                <div className="text-2xl sm:text-4xl font-black text-white text-center leading-tight">
                  {lang === 'ar' ? 'تطبيق فور بي 4B لنقل الركاب الذكي' : '4B Smart Passenger Transport'}
                </div>
                <div className="text-sm sm:text-lg font-bold text-sky-200 mt-2 text-center">
                  {lang === 'ar'
                    ? 'رحلتك أسرع وأكثر أماناً في كل مكان بمصر'
                    : 'Faster, safer, smarter rides across Egypt'}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                  {(lang === 'ar'
                    ? ['سعر عادل وثابت', 'أمان وتتبع لحظي', 'إنصاف الكابتن والعميل']
                    : ['Fair Upfront Fares', 'Live GPS Safety', 'Captain & Rider First']
                  ).map((item) => (
                    <span
                      key={item}
                      className="px-4 py-2 rounded-xl bg-[#0e2d5c]/90 border border-sky-300/50 text-xs sm:text-sm font-extrabold text-white"
                    >
                      {item}
                    </span>
                  ))}
                </div>
                <div className="absolute bottom-0 inset-x-0 h-2 bg-white/15">
                  <div className="h-full bg-sky-400" style={{ width: `${Math.round(p * 100)}%` }} />
                </div>
              </div>
            );
          }

          return (
            <div
              className="pointer-events-none absolute inset-0 z-35 flex flex-col items-center justify-center px-6 bg-gradient-to-br from-[#24073b] via-[#4f167a] to-[#1a052b] overflow-hidden"
              style={{ opacity: fade }}
            >
              <div className="text-xs sm:text-sm font-bold tracking-widest text-amber-200 mb-2">
                {lang === 'ar' ? 'فاصل إعلاني · أوشن فودز' : 'COMMERCIAL BREAK · OCEAN FOODS'}
              </div>
              <div className="text-2xl sm:text-4xl font-black text-white text-center mb-6">
                {lang === 'ar' ? 'لمبادا — طعم الويفر والشوكولاتة الأصلي' : 'Lambada — Original Wafer & Chocolate'}
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-5 w-full max-w-4xl">
                <div
                  className="w-72 sm:w-80 h-44 sm:h-52 rounded-3xl bg-[#1e0834]/92 border-2 border-amber-400/75 shadow-2xl p-3 flex items-center justify-center"
                  style={{ transform: `translateX(${Math.round((1 - slide) * -48)}px)` }}
                >
                  <img
                    src={lambadaX5CutoutUrl || assetUrl('assets/aistudio/images__1__d286d020.jpg')}
                    alt="Ocean Foods Lambada X5"
                    className="w-full h-full object-contain drop-shadow-2xl"
                  />
                </div>
                <div
                  className="w-72 sm:w-80 h-44 sm:h-52 rounded-3xl bg-[#062c22]/92 border-2 border-emerald-400/75 shadow-2xl p-3 flex items-center justify-center"
                  style={{ transform: `translateX(${Math.round((1 - slide) * 48)}px)` }}
                >
                  <img
                    src={lambadaMixCutoutUrl || assetUrl('assets/aistudio/images_8d3265df.jpg')}
                    alt="Ocean Foods Lambada Mix"
                    className="w-full h-full object-contain drop-shadow-2xl"
                  />
                </div>
              </div>
              <div className="text-sm sm:text-lg font-extrabold text-amber-200 mt-5 text-center">
                {lang === 'ar'
                  ? 'لمبادا إكس 5 أهرامات  •  لمبادا ميكس حلاوة × شوكولاتة'
                  : 'Lambada X5 Pyramids  •  Lambada Mix'}
              </div>
              <div className="text-xs font-bold tracking-widest text-purple-200 mt-1">
                OCEAN FOODS · LAMBADA
              </div>
              <div className="absolute bottom-0 inset-x-0 h-2 bg-white/15">
                <div className="h-full bg-amber-400" style={{ width: `${Math.round(p * 100)}%` }} />
              </div>
            </div>
          );
        })()}
        {/* Spatial Click-to-Place Raycaster Capture Layer */}
        {spatialPlaceMode && onSpatialStageClick && (
          <div
            onClick={(e) => {
              const camera = cameraRef.current;
              const container = mountRef.current;
              if (!camera || !container) return;
              const rect = container.getBoundingClientRect();
              const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
              const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
              const raycaster = new THREE.Raycaster();
              raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
              const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
              const hit = new THREE.Vector3();
              if (raycaster.ray.intersectPlane(floorPlane, hit)) {
                onSpatialStageClick([
                  Number(Math.max(-3.6, Math.min(3.6, hit.x)).toFixed(2)),
                  0,
                  Number(Math.max(-2.4, Math.min(1.9, hit.z)).toFixed(2)),
                ]);
              }
            }}
            className="absolute inset-0 z-25 cursor-crosshair flex items-start justify-center pt-16 pointer-events-auto"
          >
            <div className="rounded-lg border border-amber-400 bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-amber-300 shadow-lg">
              {lang === 'ar'
                ? 'اضغط على أي نقطة في أرضية الاستوديو لنقل العنصر المحدد إليها'
                : 'Click anywhere on the studio floor to place the selected item'}
            </div>
          </div>
        )}

        {/* Camera Library Framing Overlays (Split Screen / Presenter w/ Graphics) */}
        {framingOverlay === 'split_screen' && (
          <div className="pointer-events-none absolute inset-0 z-20 flex">
            <div className="flex-1 border-e-2 border-amber-400/80" />
            <div className="flex-1" />
          </div>
        )}
        {framingOverlay === 'presenter_gfx' && (
          <div className="pointer-events-none absolute end-16 top-20 z-20 hidden w-56 rounded-xl border border-amber-400/45 bg-slate-950/90 p-3 text-end sm:block">
            <div className="text-[10px] font-bold text-amber-300">
              {lang === 'ar' ? 'مساحة جرافيك المذيع' : 'Presenter GFX Slot'}
            </div>
            <div className="mt-1 text-xs font-semibold text-white">
              {show.defaultLowerThirdAr}
            </div>
          </div>
        )}

        {/* Active Animated Advertiser Brand Kit Overlay */}
        {activeBrandAd && (
          <BrandAdOverlay
            kit={activeBrandAd.kit}
            templateId={activeBrandAd.templateId}
            lang={lang}
            onClose={onDismissBrandAd}
          />
        )}
      </div>
    );
  },
);
BroadcastViewport.displayName = 'BroadcastViewport';
