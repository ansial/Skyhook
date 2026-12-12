import test from 'node:test';
import assert from 'node:assert/strict';
import { t, SUPPORTED_LANGUAGES } from './i18n';

test('i18n supports Turkish, English, Spanish, German, French', () => {
  assert.equal(SUPPORTED_LANGUAGES.some((l) => l.id === 'tr'), true);
  assert.equal(t('tr', 'title_singleplayer'), 'Tek Oyunculu');
  assert.equal(t('en', 'title_singleplayer'), 'Singleplayer');
  assert.equal(t('tr', 'respawn_eliminated'), 'Elendiniz');
  assert.equal(t('en', 'respawn_killed_by'), 'Killed By');
  assert.equal(t('tr', 'respawn_killed_by'), 'Öldüren');

  const requiredKeys = [
    'crosshair_title',
    'crosshair_style_classic',
    'crosshair_style_dot',
    'crosshair_style_circle',
    'crosshair_style_t_shape',
    'crosshair_style_x_mark',
    'crosshair_dot_color',
    'crosshair_move_spread',
    'crosshair_grapple_spread',
    'crosshair_reset',
    'title_tutorial',
    'tutorial_badge',
    'tutorial_step_counter',
    'tutorial_walk_title',
    'tutorial_walk_desc',
    'tutorial_jump_title',
    'tutorial_slide_title',
    'tutorial_grapple_title',
    'tutorial_scope_title',
    'tutorial_shoot_title',
    'tutorial_reload_title',
    'tutorial_complete_title',
    'hud_grapple_hint',
    'map_select_label',
    'map_a_name',
    'map_a_desc',
    'map_b_name',
    'map_b_desc',
    'map_c_name',
    'map_c_desc',
    'mp_select_map',
    'mp_host_selects_map',

    // General / Status
    'status_on',
    'status_off',
    'status_disabled',
    'status_active',
    'status_muted',
    'status_ready',
    'status_not_ready',
    'status_wait',
    'status_full',
    'status_join',
    'status_all',
    'status_in_match',
    'status_lobby',
    'status_dismiss',
    'status_spectating',

    // App & Errors
    'app_webgl_unavailable',
    'app_server_connect_error',
    'app_room_not_found',
    'app_room_full',

    // Pause / Settings UI
    'pause_live_match_hint',
    'pause_esc_hint',
    'pause_aimassist_pc_blocked',
    'pause_crossplay_locked',
    'pause_touch_hud_active',
    'pause_desktop_hud_active',
    'controls_header_action',
    'controls_header_category',
    'controls_header_key',
    'controls_group_movement',
    'controls_group_weapon',
    'controls_group_system',
    'action_moveForward',
    'action_moveBackward',
    'action_moveLeft',
    'action_moveRight',
    'action_jumpGrapple',
    'action_crouchSlide',
    'action_scope',
    'action_shoot',
    'action_reload',
    'action_inspect',
    'action_pause',
    'controls_press_key',
    'controls_listening_hint',
    'controls_rebind_click_hint',

    // Respawn Modal
    'respawn_ready_title',
    'respawn_recharging_title',
    'respawn_timer_label',
    'respawn_timer_ready',
    'respawn_redeploying',
    'respawn_auto_redeploy',

    // Multiplayer Lobby & Pool
    'mp_pool_mobile',
    'mp_pool_desktop',
    'mp_mobile_only',
    'mp_desktop_only',
    'mp_crossplay_off',
    'mp_joining',
    'mp_connecting',
    'mp_room_code_title',
    'mp_join_room_title',
    'mp_room_code_display_label',
    'mp_public_rooms_counter',
    'mp_you_tag',
    'mp_no_players_assigned',
    'mp_hint_need_second_player',
    'mp_hint_both_duelists_ready',
    'mp_hint_need_two_players',
    'mp_hint_balanced_teams',
    'mp_hint_all_players_ready',

    // Results Modal & Stats
    'results_deaths',
    'results_next_match',
    'results_waiting_host',
    'results_winner_name_wins',
    'results_reason_kills',
    'results_reason_timer',
    'results_reason_forfeit',
    'results_vs',

    // HUD Telemetry, Callouts & Optic
    'hud_room',
    'hud_top_rival',
    'hud_blue_you',
    'hud_red_you',
    'hud_tethered',
    'hud_hold_hook',
    'hud_key_grapple',
    'hud_optic_info',
    'hud_status_chambered',
    'hud_status_cycling',
    'hud_spectator_queue_banner',
    'hud_spectator_watching',
    'callout_shielded',
    'callout_redeployed',
    'callout_grapple_snipe',
    'callout_airborne_headshot',
    'callout_headshot_kill',
    'callout_kill_streak',
    'callout_hit_damage',
  ];

  for (const lang of SUPPORTED_LANGUAGES) {
    for (const key of requiredKeys) {
      const value = t(lang.id, key);
      assert.ok(value.length > 0 && value !== key, `Missing ${key} for ${lang.id}`);
    }
    assert.equal(
      t(lang.id, 'hud_grapple_hint').includes('E/F'),
      false,
      `hud_grapple_hint for ${lang.id} should reference airborne jump/hook instead of E/F`
    );
    assert.equal(
      t(lang.id, 'hud_help_controls').includes('2'),
      false,
      `hud_help_controls for ${lang.id} should reference RMB only instead of 2`
    );
  }
});
