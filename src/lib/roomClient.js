import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY;

export const hasSupabaseConfig = Boolean(supabaseUrl && supabaseKey);

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseKey)
  : null;

export function joinGameRoom(roomCode, playerId, onEvent, onStatusChange) {
  if (!supabase) {
    if (onStatusChange) onStatusChange('LOCAL_ONLY');
    return {
      sendEvent: () => {},
      leave: () => {},
    };
  }

  const channel = supabase.channel(`duo-arcade:${roomCode.toUpperCase()}`, {
    config: {
      broadcast: { self: false },
    },
  });

  channel
    .on('broadcast', { event: 'game_event' }, ({ payload }) => {
      if (payload?.sender !== playerId) {
        onEvent(payload);
      }
    })
    .subscribe((status) => {
      if (onStatusChange) onStatusChange(status);
    });

  const sendEvent = (type, data = {}) => {
    channel.send({
      type: 'broadcast',
      event: 'game_event',
      payload: { type, sender: playerId, ...data, ts: Date.now() },
    });
  };

  return {
    sendEvent,
    leave: () => supabase.removeChannel(channel),
  };
}