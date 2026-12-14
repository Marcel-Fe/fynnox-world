/** Pfad zu einer ausgeschnittenen Grafik unter public/art (siehe scripts/cut_assets.py). */
export function art(name: string): string {
  return `${import.meta.env.BASE_URL}art/${name}.webp`
}

const FYNNOX_FRAMES = [
  'run_1', 'run_2', 'run_3', 'run_4', 'run_5', 'run_6', 'run_7', 'run_8',
  'jump_crouch', 'jump_takeoff', 'jump_rise', 'jump_peak', 'jump_fall', 'jump_land',
  'slide_start', 'slide_loop_1', 'slide_loop_2', 'slide_loop_3', 'slide_end',
  'idle_side', 'idle_front', 'idle_34', 'celebrate', 'pointing', 'jump_happy',
].map((n) => `fynnox/${n}`)

/** Alles, was vor dem ersten Bildschirm geladen sein soll. */
export const PRELOAD = [
  ...FYNNOX_FRAMES,
  'fx/coin_1', 'fx/coin_2', 'fx/coin_3', 'fx/coin_4', 'fx/coin_5', 'fx/crystal',
  'fx/chest_closed', 'fx/chest_open', 'fx/chest_reward', 'fx/dust_small', 'fx/dust_mid', 'fx/dust_big',
  'fx/hit', 'fx/sparkle', 'fx/flag', 'fx/flag_done',
  'traps/boulder', 'traps/crate', 'traps/barrier', 'traps/plank_3',
  'board/node_normal', 'board/node_start', 'board/node_crystal', 'board/node_chest', 'board/node_event',
  'board/node_bonus', 'board/node_goal', 'board/node_question', 'board/trap_spikes', 'board/trap_lava',
  'board/bridge_broken', 'board/bridge_wood', 'board/bridge_stone', 'board/pier', 'board/lighthouse',
  'board/neon_gate', 'board/snow_path', 'board/forest_path', 'board/city_path',
  'ui/tab_world', 'ui/tab_karts', 'ui/tab_characters', 'ui/tab_shop', 'ui/tab_adventure', 'ui/tab_settings',
  'ui/coin', 'ui/crystal', 'ui/energy', 'ui/btn_play', 'ui/btn_dice', 'ui/btn_back', 'ui/btn_pause',
  'ui/chest', 'ui/map', 'ui/star', 'ui/trophy', 'ui/gift', 'ui/scroll', 'ui/warning', 'ui/skull', 'ui/event', 'ui/logo',
  'parallax/temple_far', 'parallax/temple_mid', 'parallax/hover_far', 'parallax/hover_back',
  'hover/back', 'hover/ride', 'hover/boost', 'hover/jump', 'hover/laser',
  'parallax/dive_far', 'parallax/dive_back', 'parallax/dive_mid', 'parallax/dive_front',
  'dive/swim_1', 'dive/swim_2', 'dive/swim_3', 'dive/swim_4', 'dive/swim_5', 'dive/swim_6', 'dive/swim_7', 'dive/swim_8',
  'dive/swim_big', 'dive/jelly', 'dive/urchin', 'dive/oxygen',
  'regions/city', 'regions/forest', 'regions/beach', 'regions/bay', 'regions/neon', 'regions/volcano', 'regions/snow',
]

const cache = new Map<string, HTMLImageElement>()

export function image(name: string): HTMLImageElement {
  let img = cache.get(name)
  if (!img) {
    img = new Image()
    img.src = art(name)
    cache.set(name, img)
  }
  return img
}

/** Hängt ein Bild im schlechten Netz, startet das Spiel trotzdem; es erscheint dann nachträglich. */
const MAX_WAIT_MS = 8000

function timeout(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function preload(onProgress: (share: number) => void): Promise<void> {
  let done = 0
  await Promise.all(
    PRELOAD.map(async (name) => {
      const img = image(name)
      try {
        await Promise.race([img.decode(), timeout(MAX_WAIT_MS)])
      } catch {
        // fehlendes Bild bricht das Spiel nicht ab – es wird dann einfach nicht gezeichnet
      }
      done += 1
      onProgress(done / PRELOAD.length)
    }),
  )
}
