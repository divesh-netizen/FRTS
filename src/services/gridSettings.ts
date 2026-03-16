import { useMemo } from 'react';
import { usePreferences } from '../context/PreferencesContext';

const DEFAULT_GRID_SETTINGS = {
  zone_ft_to_px: 20,
  zone_grid_lines_ft: 2,
  grid_gap_px: 1,
  movement: {
    jitter_ft: 0.5,
    stationary_ft: 1,
    valid_move_ft: 2,
    teleport_ft: 15
  }
};

const getPrefValue = (prefs, name) => {
  const pref = prefs.find(p => p.name === name);
  if (!pref) return null;

  if (pref.overridden_value !== null && pref.overridden_value !== undefined)
    return pref.overridden_value;

  return pref.default_value;
};

export const useGridSettings = () => {
  const { preferences } = usePreferences();

  return useMemo(() => {
    const zone_ft_to_px =
      Number(getPrefValue(preferences, 'ZONE_PX_TO_FT')) ||
      DEFAULT_GRID_SETTINGS.zone_ft_to_px;

    const zone_grid_lines_ft =
      Number(getPrefValue(preferences, 'UI_AUTO_ZONE_GRID_LINES_FT')) ||
      DEFAULT_GRID_SETTINGS.zone_grid_lines_ft;

    const grid_gap_px =
      Number(getPrefValue(preferences, 'UI_AUTO_ZONE_GRID_GAP_PX')) ||
      DEFAULT_GRID_SETTINGS.grid_gap_px;

    const GRID_SIZE_PX = zone_ft_to_px * zone_grid_lines_ft;

    return {
      zone_ft_to_px,
      zone_grid_lines_ft,
      grid_gap_px,
      GRID_SIZE_PX,
      movement: DEFAULT_GRID_SETTINGS.movement,
      MOVEMENT_THRESHOLDS_PX: {
        jitter_px:
          DEFAULT_GRID_SETTINGS.movement.jitter_ft * zone_ft_to_px,

        stationary_px:
          DEFAULT_GRID_SETTINGS.movement.stationary_ft * zone_ft_to_px,

        valid_move_px:
          DEFAULT_GRID_SETTINGS.movement.valid_move_ft * zone_ft_to_px,

        teleport_px:
          DEFAULT_GRID_SETTINGS.movement.teleport_ft * zone_ft_to_px
      }
    };
  }, [preferences]);
};
