/**
 * Rich procedural gesture engine with 60 distinct natural broadcast host movements.
 * Randomizes hand (L/R/both), tempo (slow/normal/crisp), intensity (force), and hold duration (2.2s–10s)
 * including picking up/reading a 4B-branded cue card, writing notes with a pen, touching brow/chin,
 * counting points, welcoming sweeps, and relaxed listening shifts.
 */

export type GestureCategory =
  | 'speech_open'
  | 'emphasis'
  | 'count_points'
  | 'paper_hold'
  | 'pen_write'
  | 'brow_touch'
  | 'chin_think'
  | 'desk_tap'
  | 'listen_nod'
  | 'welcome_wave'
  | 'shoulder_relax'
  | 'screen_point';

export interface GestureDefinition {
  id: string;
  category: GestureCategory;
  speakingOnly: boolean;
  handMode: 'L' | 'R' | 'both' | 'any';
  minDurSec: number;
  maxDurSec: number;
  /** Target arm pose deltas in radians [upperZ, upperX, forearmX, forearmY] */
  upperZ: number;
  upperX: number;
  forearmX: number;
  forearmY: number;
  /** Subtle head & torso accents [spineX, headYaw, headPitch, headRoll] */
  spineX: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  /** 0..1 prop visibility / lift weights */
  paperLift: number;
  penWrite: number;
  oscFreq: number;
  oscAmp: number;
}

/**
 * 60 distinct curated broadcast gestures covering natural human anchor body language.
 */
export const ANCHOR_GESTURES: GestureDefinition[] = [
  // 1-8: Calm Open Palms (Poised Broadcast Explanation at comfortable chest/desk height)
  { id: 'open_welcome_01', category: 'speech_open', speakingOnly: true, handMode: 'both', minDurSec: 2.8, maxDurSec: 4.8, upperZ: -0.74, upperX: -0.32, forearmX: -0.84, forearmY: -0.46, spineX: 0.018, headYaw: 0, headPitch: -0.01, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.1, oscAmp: 0.075 },
  { id: 'open_explain_02', category: 'speech_open', speakingOnly: true, handMode: 'any', minDurSec: 2.5, maxDurSec: 4.2, upperZ: -0.76, upperX: -0.31, forearmX: -0.82, forearmY: -0.44, spineX: 0.014, headYaw: 0.025, headPitch: 0, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.3, oscAmp: 0.082 },
  { id: 'open_wide_03', category: 'speech_open', speakingOnly: true, handMode: 'both', minDurSec: 2.8, maxDurSec: 4.8, upperZ: -0.70, upperX: -0.33, forearmX: -0.86, forearmY: -0.50, spineX: 0.02, headYaw: 0, headPitch: -0.012, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 1.9, oscAmp: 0.08 },
  { id: 'open_gentle_04', category: 'speech_open', speakingOnly: true, handMode: 'any', minDurSec: 2.4, maxDurSec: 4.2, upperZ: -0.78, upperX: -0.29, forearmX: -0.78, forearmY: -0.42, spineX: 0.01, headYaw: -0.02, headPitch: 0.008, headRoll: -0.012, paperLift: 0, penWrite: 0, oscFreq: 1.8, oscAmp: 0.068 },
  { id: 'open_arc_05', category: 'speech_open', speakingOnly: true, handMode: 'any', minDurSec: 2.6, maxDurSec: 4.6, upperZ: -0.72, upperX: -0.34, forearmX: -0.84, forearmY: -0.46, spineX: 0.015, headYaw: 0.03, headPitch: -0.008, headRoll: 0.016, paperLift: 0, penWrite: 0, oscFreq: 2.0, oscAmp: 0.078 },
  { id: 'open_soft_both_06', category: 'speech_open', speakingOnly: true, handMode: 'both', minDurSec: 2.6, maxDurSec: 4.4, upperZ: -0.76, upperX: -0.30, forearmX: -0.82, forearmY: -0.44, spineX: 0.014, headYaw: 0, headPitch: 0.008, headRoll: 0.01, paperLift: 0, penWrite: 0, oscFreq: 2.2, oscAmp: 0.07 },
  { id: 'open_high_07', category: 'speech_open', speakingOnly: true, handMode: 'both', minDurSec: 2.4, maxDurSec: 3.8, upperZ: -0.72, upperX: -0.35, forearmX: -0.88, forearmY: -0.46, spineX: 0.018, headYaw: 0.02, headPitch: -0.014, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.4, oscAmp: 0.084 },
  { id: 'open_sweep_08', category: 'speech_open', speakingOnly: true, handMode: 'both', minDurSec: 2.8, maxDurSec: 4.6, upperZ: -0.74, upperX: -0.32, forearmX: -0.85, forearmY: -0.48, spineX: 0.014, headYaw: -0.025, headPitch: -0.006, headRoll: -0.012, paperLift: 0, penWrite: 0, oscFreq: 1.9, oscAmp: 0.074 },

  // 9-16: Subtle Broadcast Emphasis Beats
  { id: 'emph_chop_09', category: 'emphasis', speakingOnly: true, handMode: 'any', minDurSec: 2.2, maxDurSec: 3.6, upperZ: -0.74, upperX: -0.33, forearmX: -0.88, forearmY: -0.42, spineX: 0.024, headYaw: 0, headPitch: 0.022, headRoll: 0.008, paperLift: 0, penWrite: 0, oscFreq: 2.8, oscAmp: 0.085 },
  { id: 'emph_double_10', category: 'emphasis', speakingOnly: true, handMode: 'both', minDurSec: 2.4, maxDurSec: 3.8, upperZ: -0.73, upperX: -0.34, forearmX: -0.89, forearmY: -0.43, spineX: 0.026, headYaw: 0, headPitch: 0.018, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 2.6, oscAmp: 0.082 },
  { id: 'emph_press_11', category: 'emphasis', speakingOnly: true, handMode: 'any', minDurSec: 2.4, maxDurSec: 3.8, upperZ: -0.77, upperX: -0.29, forearmX: -0.78, forearmY: -0.40, spineX: 0.022, headYaw: 0.015, headPitch: 0.018, headRoll: -0.008, paperLift: 0, penWrite: 0, oscFreq: 2.5, oscAmp: 0.075 },
  { id: 'emph_raise_12', category: 'emphasis', speakingOnly: true, handMode: 'both', minDurSec: 2.2, maxDurSec: 3.6, upperZ: -0.72, upperX: -0.35, forearmX: -0.90, forearmY: -0.44, spineX: 0.02, headYaw: -0.015, headPitch: -0.012, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.6, oscAmp: 0.084 },
  { id: 'emph_pulse_13', category: 'emphasis', speakingOnly: true, handMode: 'both', minDurSec: 2.4, maxDurSec: 4.0, upperZ: -0.75, upperX: -0.32, forearmX: -0.85, forearmY: -0.44, spineX: 0.02, headYaw: 0, headPitch: 0.014, headRoll: 0.01, paperLift: 0, penWrite: 0, oscFreq: 2.7, oscAmp: 0.08 },
  { id: 'emph_lean_in_14', category: 'emphasis', speakingOnly: true, handMode: 'both', minDurSec: 2.6, maxDurSec: 4.4, upperZ: -0.76, upperX: -0.34, forearmX: -0.86, forearmY: -0.46, spineX: 0.036, headYaw: 0, headPitch: 0.014, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 2.2, oscAmp: 0.072 },
  { id: 'emph_crisp_15', category: 'emphasis', speakingOnly: true, handMode: 'any', minDurSec: 2.2, maxDurSec: 3.4, upperZ: -0.73, upperX: -0.34, forearmX: -0.88, forearmY: -0.42, spineX: 0.024, headYaw: 0.02, headPitch: 0.022, headRoll: -0.012, paperLift: 0, penWrite: 0, oscFreq: 2.9, oscAmp: 0.086 },
  { id: 'emph_steady_16', category: 'emphasis', speakingOnly: true, handMode: 'any', minDurSec: 2.4, maxDurSec: 4.2, upperZ: -0.76, upperX: -0.31, forearmX: -0.84, forearmY: -0.42, spineX: 0.018, headYaw: -0.02, headPitch: 0.012, headRoll: 0.008, paperLift: 0, penWrite: 0, oscFreq: 2.2, oscAmp: 0.07 },

  // 17-22: Calm Point Counting (controlled conversational reach, no skyward arm sticking)
  { id: 'count_one_17', category: 'count_points', speakingOnly: true, handMode: 'R', minDurSec: 2.2, maxDurSec: 3.4, upperZ: -0.73, upperX: -0.35, forearmX: -0.90, forearmY: -0.44, spineX: 0.016, headYaw: 0.015, headPitch: -0.01, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.4, oscAmp: 0.072 },
  { id: 'count_two_18', category: 'count_points', speakingOnly: true, handMode: 'R', minDurSec: 2.4, maxDurSec: 3.8, upperZ: -0.72, upperX: -0.34, forearmX: -0.88, forearmY: -0.46, spineX: 0.018, headYaw: -0.015, headPitch: -0.006, headRoll: -0.012, paperLift: 0, penWrite: 0, oscFreq: 2.5, oscAmp: 0.075 },
  { id: 'count_three_19', category: 'count_points', speakingOnly: true, handMode: 'L', minDurSec: 2.4, maxDurSec: 3.8, upperZ: -0.72, upperX: -0.34, forearmX: -0.88, forearmY: -0.46, spineX: 0.015, headYaw: 0.02, headPitch: -0.01, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.4, oscAmp: 0.075 },
  { id: 'count_compare_20', category: 'count_points', speakingOnly: true, handMode: 'both', minDurSec: 2.6, maxDurSec: 4.4, upperZ: -0.73, upperX: -0.33, forearmX: -0.86, forearmY: -0.45, spineX: 0.014, headYaw: 0.036, headPitch: 0, headRoll: 0.016, paperLift: 0, penWrite: 0, oscFreq: 2.0, oscAmp: 0.078 },
  { id: 'count_balance_21', category: 'count_points', speakingOnly: true, handMode: 'both', minDurSec: 2.6, maxDurSec: 4.2, upperZ: -0.71, upperX: -0.31, forearmX: -0.84, forearmY: -0.48, spineX: 0.01, headYaw: -0.03, headPitch: 0.008, headRoll: -0.016, paperLift: 0, penWrite: 0, oscFreq: 1.9, oscAmp: 0.075 },
  { id: 'count_list_22', category: 'count_points', speakingOnly: true, handMode: 'any', minDurSec: 2.3, maxDurSec: 3.8, upperZ: -0.73, upperX: -0.33, forearmX: -0.88, forearmY: -0.44, spineX: 0.016, headYaw: 0.015, headPitch: 0, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 2.4, oscAmp: 0.072 },

  // 23-30: Holding & Reading Cue Card in Cupped Palm (used ONLY when allowHeldProps is true)
  { id: 'paper_quick_23', category: 'paper_hold', speakingOnly: true, handMode: 'L', minDurSec: 2.6, maxDurSec: 4.0, upperZ: -0.74, upperX: -0.36, forearmX: -0.94, forearmY: -0.48, spineX: 0.018, headYaw: -0.04, headPitch: 0.09, headRoll: 0.012, paperLift: 1, penWrite: 0, oscFreq: 1.0, oscAmp: 0.018 },
  { id: 'paper_read_24', category: 'paper_hold', speakingOnly: true, handMode: 'L', minDurSec: 4.2, maxDurSec: 6.5, upperZ: -0.73, upperX: -0.37, forearmX: -0.96, forearmY: -0.50, spineX: 0.016, headYaw: -0.05, headPitch: 0.11, headRoll: 0.015, paperLift: 1, penWrite: 0, oscFreq: 0.9, oscAmp: 0.015 },
  { id: 'paper_show_25', category: 'paper_hold', speakingOnly: true, handMode: 'R', minDurSec: 3.8, maxDurSec: 6.0, upperZ: -0.72, upperX: -0.38, forearmX: -0.96, forearmY: -0.50, spineX: 0.02, headYaw: 0.035, headPitch: 0.08, headRoll: -0.014, paperLift: 1, penWrite: 0, oscFreq: 1.0, oscAmp: 0.018 },
  { id: 'paper_glance_26', category: 'paper_hold', speakingOnly: true, handMode: 'R', minDurSec: 2.4, maxDurSec: 3.6, upperZ: -0.74, upperX: -0.36, forearmX: -0.92, forearmY: -0.46, spineX: 0.016, headYaw: 0.04, headPitch: 0.10, headRoll: -0.01, paperLift: 1, penWrite: 0, oscFreq: 1.0, oscAmp: 0.014 },
  { id: 'paper_deep_27', category: 'paper_hold', speakingOnly: true, handMode: 'L', minDurSec: 4.5, maxDurSec: 7.0, upperZ: -0.73, upperX: -0.38, forearmX: -0.96, forearmY: -0.50, spineX: 0.022, headYaw: -0.05, headPitch: 0.12, headRoll: 0.018, paperLift: 1, penWrite: 0, oscFreq: 0.85, oscAmp: 0.014 },
  { id: 'paper_brief_28', category: 'paper_hold', speakingOnly: true, handMode: 'L', minDurSec: 2.6, maxDurSec: 4.2, upperZ: -0.74, upperX: -0.36, forearmX: -0.94, forearmY: -0.46, spineX: 0.015, headYaw: -0.03, headPitch: 0.08, headRoll: 0.01, paperLift: 1, penWrite: 0, oscFreq: 1.1, oscAmp: 0.016 },
  { id: 'paper_check_29', category: 'paper_hold', speakingOnly: true, handMode: 'R', minDurSec: 3.2, maxDurSec: 5.2, upperZ: -0.73, upperX: -0.37, forearmX: -0.95, forearmY: -0.48, spineX: 0.018, headYaw: 0.04, headPitch: 0.09, headRoll: -0.012, paperLift: 1, penWrite: 0, oscFreq: 1.0, oscAmp: 0.016 },
  { id: 'paper_present_30', category: 'paper_hold', speakingOnly: true, handMode: 'L', minDurSec: 4.0, maxDurSec: 6.4, upperZ: -0.72, upperX: -0.38, forearmX: -0.95, forearmY: -0.50, spineX: 0.02, headYaw: -0.03, headPitch: 0.08, headRoll: 0.014, paperLift: 1, penWrite: 0, oscFreq: 0.95, oscAmp: 0.016 },

  // 31-37: Calm Desk Note Writing (Hand lowered naturally to desk pad)
  { id: 'pen_note_short_31', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 2.6, maxDurSec: 4.0, upperZ: -0.78, upperX: -0.24, forearmX: -0.64, forearmY: -0.48, spineX: 0.045, headYaw: 0.05, headPitch: 0.17, headRoll: 0.015, paperLift: 0, penWrite: 1, oscFreq: 5.2, oscAmp: 0.022 },
  { id: 'pen_write_long_32', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 4.5, maxDurSec: 7.2, upperZ: -0.77, upperX: -0.25, forearmX: -0.66, forearmY: -0.50, spineX: 0.052, headYaw: 0.06, headPitch: 0.19, headRoll: 0.02, paperLift: 0, penWrite: 1, oscFreq: 4.8, oscAmp: 0.026 },
  { id: 'pen_check_33', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 3.2, maxDurSec: 5.2, upperZ: -0.78, upperX: -0.24, forearmX: -0.64, forearmY: -0.49, spineX: 0.045, headYaw: 0.045, headPitch: 0.16, headRoll: 0.015, paperLift: 0, penWrite: 1, oscFreq: 4.2, oscAmp: 0.02 },
  { id: 'pen_underline_34', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 2.6, maxDurSec: 4.0, upperZ: -0.79, upperX: -0.23, forearmX: -0.63, forearmY: -0.51, spineX: 0.048, headYaw: 0.05, headPitch: 0.18, headRoll: 0.015, paperLift: 0, penWrite: 1, oscFreq: 3.8, oscAmp: 0.024 },
  { id: 'pen_hesitate_35', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 2.4, maxDurSec: 3.6, upperZ: -0.77, upperX: -0.23, forearmX: -0.62, forearmY: -0.46, spineX: 0.036, headYaw: 0.04, headPitch: 0.14, headRoll: 0.01, paperLift: 0, penWrite: 1, oscFreq: 3.0, oscAmp: 0.018 },
  { id: 'pen_jot_both_36', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 4.0, maxDurSec: 6.4, upperZ: -0.78, upperX: -0.25, forearmX: -0.65, forearmY: -0.50, spineX: 0.05, headYaw: 0.055, headPitch: 0.18, headRoll: 0.018, paperLift: 0, penWrite: 1, oscFreq: 5.0, oscAmp: 0.024 },
  { id: 'pen_tick_37', category: 'pen_write', speakingOnly: true, handMode: 'R', minDurSec: 2.8, maxDurSec: 4.4, upperZ: -0.78, upperX: -0.24, forearmX: -0.64, forearmY: -0.48, spineX: 0.045, headYaw: 0.045, headPitch: 0.16, headRoll: 0.015, paperLift: 0, penWrite: 1, oscFreq: 4.4, oscAmp: 0.022 },

  // 38-41: Grounded Conversational Desk Gestures (replaced face-hover poses with natural desk-level open turns)
  { id: 'brow_touch_38', category: 'brow_touch', speakingOnly: true, handMode: 'both', minDurSec: 2.4, maxDurSec: 3.6, upperZ: -0.76, upperX: -0.32, forearmX: -0.84, forearmY: -0.46, spineX: 0.016, headYaw: -0.025, headPitch: 0.024, headRoll: -0.022, paperLift: 0, penWrite: 0, oscFreq: 1.6, oscAmp: 0.045 },
  { id: 'temple_brush_39', category: 'brow_touch', speakingOnly: true, handMode: 'any', minDurSec: 2.4, maxDurSec: 3.6, upperZ: -0.76, upperX: -0.31, forearmX: -0.82, forearmY: -0.44, spineX: 0.014, headYaw: 0.025, headPitch: 0.02, headRoll: 0.022, paperLift: 0, penWrite: 0, oscFreq: 1.6, oscAmp: 0.045 },
  { id: 'brow_think_40', category: 'brow_touch', speakingOnly: true, handMode: 'both', minDurSec: 2.5, maxDurSec: 3.8, upperZ: -0.77, upperX: -0.30, forearmX: -0.80, forearmY: -0.44, spineX: 0.018, headYaw: -0.02, headPitch: 0.032, headRoll: -0.02, paperLift: 0, penWrite: 0, oscFreq: 1.5, oscAmp: 0.04 },
  { id: 'hair_adjust_41', category: 'brow_touch', speakingOnly: true, handMode: 'any', minDurSec: 2.3, maxDurSec: 3.4, upperZ: -0.77, upperX: -0.30, forearmX: -0.80, forearmY: -0.44, spineX: 0.012, headYaw: 0.02, headPitch: 0.018, headRoll: 0.018, paperLift: 0, penWrite: 0, oscFreq: 1.7, oscAmp: 0.045 },

  // 42-46: Calm Reflective Listening / Thoughtful Pauses (Grounded Desk Rest)
  { id: 'chin_rest_42', category: 'chin_think', speakingOnly: false, handMode: 'both', minDurSec: 3.4, maxDurSec: 5.8, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.01, headYaw: 0, headPitch: 0.012, headRoll: 0.016, paperLift: 0, penWrite: 0, oscFreq: 0.6, oscAmp: 0.01 },
  { id: 'chin_listen_43', category: 'chin_think', speakingOnly: false, handMode: 'both', minDurSec: 3.6, maxDurSec: 6.2, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.01, headYaw: 0, headPitch: 0.014, headRoll: -0.016, paperLift: 0, penWrite: 0, oscFreq: 0.6, oscAmp: 0.01 },
  { id: 'chin_ponder_44', category: 'chin_think', speakingOnly: false, handMode: 'both', minDurSec: 3.0, maxDurSec: 5.0, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.008, headYaw: 0, headPitch: 0.01, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 0.6, oscAmp: 0.01 },
  { id: 'chin_nod_45', category: 'chin_think', speakingOnly: false, handMode: 'both', minDurSec: 3.2, maxDurSec: 5.2, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.012, headYaw: 0, headPitch: 0.02, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.6, oscAmp: 0.01 },
  { id: 'chin_brief_46', category: 'chin_think', speakingOnly: false, handMode: 'both', minDurSec: 2.6, maxDurSec: 4.2, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.008, headYaw: 0, headPitch: 0.012, headRoll: 0.01, paperLift: 0, penWrite: 0, oscFreq: 0.6, oscAmp: 0.01 },

  // 47-50: Poised Desk Rest (Listening posture anchored on desk)
  { id: 'desk_tap_47', category: 'desk_tap', speakingOnly: false, handMode: 'both', minDurSec: 3.0, maxDurSec: 5.0, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0, headYaw: 0, headPitch: 0, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.5, oscAmp: 0.008 },
  { id: 'desk_fold_48', category: 'desk_tap', speakingOnly: false, handMode: 'both', minDurSec: 4.0, maxDurSec: 7.0, upperZ: -0.79, upperX: -0.25, forearmX: -0.77, forearmY: -0.44, spineX: 0, headYaw: 0, headPitch: 0, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.5, oscAmp: 0.008 },
  { id: 'desk_slide_49', category: 'desk_tap', speakingOnly: false, handMode: 'both', minDurSec: 3.0, maxDurSec: 4.8, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0, headYaw: 0, headPitch: 0, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.5, oscAmp: 0.008 },
  { id: 'desk_poise_50', category: 'desk_tap', speakingOnly: false, handMode: 'both', minDurSec: 3.6, maxDurSec: 6.0, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0, headYaw: 0, headPitch: 0, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.5, oscAmp: 0.008 },

  // 51-54: Polite Attentive Listening Nods
  { id: 'listen_agree_51', category: 'listen_nod', speakingOnly: false, handMode: 'both', minDurSec: 3.0, maxDurSec: 5.0, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.015, headYaw: 0, headPitch: 0.025, headRoll: 0.012, paperLift: 0, penWrite: 0, oscFreq: 0.7, oscAmp: 0.01 },
  { id: 'listen_tilt_52', category: 'listen_nod', speakingOnly: false, handMode: 'both', minDurSec: 3.2, maxDurSec: 5.4, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.012, headYaw: 0, headPitch: 0.016, headRoll: 0.022, paperLift: 0, penWrite: 0, oscFreq: 0.7, oscAmp: 0.01 },
  { id: 'listen_warm_53', category: 'listen_nod', speakingOnly: false, handMode: 'both', minDurSec: 3.0, maxDurSec: 5.0, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.014, headYaw: 0, headPitch: 0.02, headRoll: -0.018, paperLift: 0, penWrite: 0, oscFreq: 0.7, oscAmp: 0.01 },
  { id: 'listen_soft_54', category: 'listen_nod', speakingOnly: false, handMode: 'both', minDurSec: 2.8, maxDurSec: 4.6, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0.01, headYaw: 0, headPitch: 0.018, headRoll: 0.014, paperLift: 0, penWrite: 0, oscFreq: 0.7, oscAmp: 0.01 },

  // 55-57: Warm Welcoming Host Gestures (Speaking)
  { id: 'welcome_hand_55', category: 'welcome_wave', speakingOnly: true, handMode: 'both', minDurSec: 2.4, maxDurSec: 4.0, upperZ: -0.72, upperX: -0.34, forearmX: -0.88, forearmY: -0.46, spineX: 0.02, headYaw: 0, headPitch: -0.012, headRoll: 0.016, paperLift: 0, penWrite: 0, oscFreq: 2.4, oscAmp: 0.078 },
  { id: 'welcome_back_56', category: 'welcome_wave', speakingOnly: true, handMode: 'both', minDurSec: 2.6, maxDurSec: 4.2, upperZ: -0.73, upperX: -0.33, forearmX: -0.86, forearmY: -0.48, spineX: 0.022, headYaw: 0, headPitch: -0.015, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 2.1, oscAmp: 0.074 },
  { id: 'welcome_warm_57', category: 'welcome_wave', speakingOnly: true, handMode: 'any', minDurSec: 2.4, maxDurSec: 4.0, upperZ: -0.74, upperX: -0.33, forearmX: -0.86, forearmY: -0.46, spineX: 0.018, headYaw: -0.02, headPitch: -0.008, headRoll: -0.012, paperLift: 0, penWrite: 0, oscFreq: 2.2, oscAmp: 0.072 },

  // 58-59: Calm Posture Shifts
  { id: 'relax_breath_58', category: 'shoulder_relax', speakingOnly: false, handMode: 'both', minDurSec: 3.4, maxDurSec: 5.4, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0, headYaw: 0, headPitch: 0, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.5, oscAmp: 0.008 },
  { id: 'relax_settle_59', category: 'shoulder_relax', speakingOnly: false, handMode: 'both', minDurSec: 3.2, maxDurSec: 5.0, upperZ: -0.78, upperX: -0.26, forearmX: -0.78, forearmY: -0.42, spineX: 0, headYaw: 0, headPitch: 0, headRoll: 0, paperLift: 0, penWrite: 0, oscFreq: 0.5, oscAmp: 0.008 },

  // 60: Gentle Gesture Toward Studio Graphic (Speaking — stays compact near desk level)
  { id: 'screen_point_60', category: 'screen_point', speakingOnly: true, handMode: 'any', minDurSec: 2.4, maxDurSec: 4.0, upperZ: -0.71, upperX: -0.33, forearmX: -0.84, forearmY: -0.40, spineX: 0.015, headYaw: -0.055, headPitch: -0.006, headRoll: 0.016, paperLift: 0, penWrite: 0, oscFreq: 2.0, oscAmp: 0.068 },
];

export interface ActiveGestureInstance {
  def: GestureDefinition;
  hand: 'L' | 'R' | 'both';
  durationSec: number;
  elapsedSec: number;
  intensity: number; // 0.55..0.88 poised broadcast force
  tempoScale: number; // 0.78..1.18 calm speed
  phase: number;
}

export function pickRandomGesture(isSpeaking: boolean, lastId?: string): ActiveGestureInstance {
  const pool = ANCHOR_GESTURES.filter(
    (g) => (isSpeaking ? true : !g.speakingOnly) && g.id !== lastId,
  );
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? ANCHOR_GESTURES[0];

  let hand: 'L' | 'R' | 'both' = 'both';
  if (chosen.handMode === 'any') {
    hand = Math.random() < 0.5 ? 'L' : 'R';
  } else {
    hand = chosen.handMode;
  }

  const durationSec =
    chosen.minDurSec + Math.random() * (chosen.maxDurSec - chosen.minDurSec);
  const intensity = isSpeaking ? 0.58 + Math.random() * 0.28 : 0.0;
  const tempoScale = 0.78 + Math.random() * 0.36;

  return {
    def: chosen,
    hand,
    durationSec,
    elapsedSec: 0,
    intensity,
    tempoScale,
    phase: Math.random() * Math.PI * 2,
  };
}

/** Smooth bell envelope (ramps in 0..0.18, holds 0.18..0.80, releases 0.80..1.0) */
export function gestureEnvelope(progress01: number): number {
  const p = Math.max(0, Math.min(1, progress01));
  if (p < 0.18) {
    const t = p / 0.18;
    return t * t * (3 - 2 * t);
  }
  if (p > 0.80) {
    const t = (1 - p) / 0.20;
    return t * t * (3 - 2 * t);
  }
  return 1;
}
