# Turn the downloaded CC0 recordings into the game's sounds (public/sfx/*.ogg); sources and licences in
# public/sfx/CREDITS.md.
#   blender -b -P tools/blender_sfx.py -- <download folder>[:<second download folder>...] <out folder>
#   (each folder holds the downloads, the .zip/.7z ones unpacked into x_<name>/ folders beside them)
# Short effects: leading silence cut, the tail cut where it fades out, mono, peak-levelled (a cap on the gain, so a
# quiet
# recording isn't blown up into hiss), Ogg Vorbis at 80 kbps. Each effect may have several takes (name_1, name_2, ...).
# Beds (ambience and music): a slice of the recording, levelled to a loudness, its end faded into its start so it
# loops without a seam, Ogg Vorbis at a low rate (ambience mono, music stereo).
import aud, sys, os, numpy as np

a = sys.argv[sys.argv.index('--') + 1:]
SRCS, OUT = a[0].split(':'), a[1]
def find(p):   # a source clip, in whichever download folder has it
    for d in SRCS:
        if os.path.exists(os.path.join(d, p)): return os.path.join(d, p)
    raise FileNotFoundError(p)
os.makedirs(OUT, exist_ok=True)
RPG, CRE, KEN = 'x_80-CC0-RPG-SFX_0/', 'x_80-CC0-creature-SFX_0/', 'x_RPGsounds_Kenney/OGG/'
SW, CL = 'x_sword_-_starninjas_1/sword - StarNinjas/', 'x_sword_clash_-_starninjas_0/'
# the second download (a real bow, and better death cries)
BAT, TINY, DOG, MON = 'x_battle_sound_effects_0/battle_sound_effects/', 'x_tinysized/sfx-cc0/', 'x_dog_0/dog/', 'x_monster_sfx_pack/monster_sfx_pack/'
# the third download (ice, for the archer's Frost skills)
ICE, SHAT = 'x_icespells/', 'x_iceshatters/IceShatters/'

# game sound name -> source clips (one output file per clip: name_1.ogg, name_2.ogg, ...)
FX = {
    'swing': [RPG + 'blade_01.ogg', RPG + 'blade_02.ogg', RPG + 'blade_03.ogg', SW + 'sword.3.ogg', SW + 'sword.6.ogg'],
    'hit': [KEN + 'chop.ogg', RPG + 'wood_03.ogg', RPG + 'item_wood_03.ogg', RPG + 'misc_02.ogg'],
    'crit': [RPG + 'metal_02.ogg', RPG + 'metal_03.ogg'],
    'block': [CL + 'sword_clash.2.ogg', CL + 'sword_clash.5.ogg', CL + 'sword_clash.4.ogg'],
    'bow': [BAT + 'Bow.wav'],
    'arrow': [TINY + 'tin-whistle-whoosh-01.wav', TINY + 'tin-whistle-whoosh-02.wav'],
    'thunk': [RPG + 'item_wood_02.ogg', RPG + 'wood_02.ogg'],
    'roll': [KEN + 'cloth1.ogg', KEN + 'cloth2.ogg'],
    'fire': [
        RPG + 'spell_fire_01.ogg', RPG + 'spell_fire_03.ogg', RPG + 'spell_fire_06.ogg', RPG + 'spell_fire_07.ogg'
    ],
    'frost': [RPG + 'item_gem_04.ogg', RPG + 'item_gem_02.ogg'],
    'magic': [RPG + 'spell_01.ogg', RPG + 'spell_02.ogg'],
    'poison': [RPG + 'creature_slime_01.ogg', RPG + 'creature_slime_02.ogg', RPG + 'creature_slime_03.ogg'],
    'rubble': [RPG + 'stones_03.ogg', RPG + 'stones_01.ogg'],
    'potion': [CRE + 'burble_01.ogg', CRE + 'burble_02.ogg'],
    'warcry': [CRE + 'troll_03.ogg', CRE + 'troll_02.ogg'],
    'growl': [DOG + 'dog-growl.flac', DOG + 'dog-snarl.flac', DOG + 'dog-grumble.flac'],
    'wdeath': [MON + 'monster-5.wav', DOG + 'dog-grumble.flac'],                     # a wolf dies
    'bdeath': [MON + 'monster-6.wav', MON + 'monster-8.wav', MON + 'monster-1.wav'],  # a bear (or the Hollow King) dies
    'howl': [CRE + 'howl.ogg'],
    'roar': [RPG + 'creature_roar_01.ogg', RPG + 'creature_roar_03.ogg', CRE + 'roar_02.ogg', CRE + 'monster_04.ogg'],
    'grunt': [CRE + 'grunt_01.ogg', CRE + 'grunt_03.ogg', CRE + 'grunt_04.ogg', CRE + 'grunt_05.ogg'],
    'step_stone': [
        KEN + 'footstep00.ogg', KEN + 'footstep01.ogg', KEN + 'footstep02.ogg', KEN + 'footstep03.ogg',
        KEN + 'footstep07.ogg', KEN + 'footstep08.ogg'
    ],
    'step_grass': [KEN + 'footstep04.ogg', KEN + 'footstep05.ogg', KEN + 'footstep06.ogg', KEN + 'footstep09.ogg'],
    'coins': [RPG + 'item_coins_01.ogg', RPG + 'item_coins_02.ogg', RPG + 'item_coins_03.ogg'],
    'drop': [RPG + 'item_misc_01.ogg', RPG + 'item_misc_02.ogg', RPG + 'item_misc_04.ogg'],
    'rare': [RPG + 'item_gem_01.ogg', RPG + 'item_gem_03.ogg'],
    'deny': [RPG + 'lock_01.ogg', RPG + 'lock_02.ogg'],
    'click': [KEN + 'metalLatch.ogg'],
    'page': [KEN + 'bookFlip2.ogg', KEN + 'bookFlip3.ogg', KEN + 'bookOpen.ogg'],
    'close': [KEN + 'bookClose.ogg'],
    'anvil': [KEN + 'metalPot1.ogg', RPG + 'metal_02.ogg'],
    'crack': [RPG + 'stones_04.ogg', RPG + 'item_stone_01.ogg'],
    'gull': ['Seagull_Ambient_1.wav'],
    # Frost skills: the cast's cold rush, a thing freezing solid, ice breaking, a long crack
    'icecast': [ICE + 'ice.wav'],
    'freeze': ['freeze.wav', ICE + 'coldsnap.wav'],
    'shatter': [SHAT + 'LedasLuzta.ogg', SHAT + 'LedasLuzta2.ogg', SHAT + 'LedasLuzta4.ogg', SHAT + 'LedasLuzta5.ogg'],
    'icecrack': [SHAT + 'LedasLuzta33.ogg'],
}
# slices of long recordings used as one-shot effects: name -> (source, start s, length s); faded in and out
SLICE = {'gale': ('windy_ambiance_0.ogg', 18, 6.5)}   # the wind of a Blizzard
# long recordings of many takes: name -> (source, how many takes to cut out of it; the loudest are kept)
SPLIT = {'hdeath': ('death_pain_grunts.wav', 6)}   # a man dies (bandits, cultists, brutes, players)
# beds: name -> (source, start s, length s, target loudness (rms), channels, rate, kbps)
BEDS = {
    'amb_birds': ('amb_morning_0.ogg', 2, 50, 0.06, 1, 32000, 56),
    'amb_wind': ('windy_ambiance_0.ogg', 10, 40, 0.07, 1, 32000, 48),
    'amb_crickets': ('crickets_1.mp3', 0, 11.4, 0.05, 1, 32000, 48),
    'amb_fire': ('fire-1_0.ogg', 0, 3.5, 0.08, 1, 32000, 56),
    'amb_cave': ('dark_cavern_ambient_002.ogg', 0, 60, 0.07, 1, 32000, 48),
    'mus_town': ('The_Old_Tower_Inn.mp3', 0, 105, 0.09, 2, 44100, 80),
    'mus_wilds': ('forest_2_0.ogg', 0, 136, 0.09, 2, 44100, 72),
    'mus_cave': ('dungeon_ambient_1_0.ogg', 0, 94, 0.09, 2, 44100, 64),
}

def load(p, ch):
    s = aud.Sound(find(p))
    sr = int(s.specs[0])
    x = s.data().astype(np.float32)
    if x.ndim == 1:
        x = x[:, None]
    x = x.mean(axis=1, keepdims=True) if ch == 1 else (x if x.shape[1] == 2 else np.repeat(x, 2, axis=1))
    return x, sr

def write(x, sr, name, ch, kbps, rate=None):
    s = aud.Sound.buffer(np.ascontiguousarray(x, dtype=np.float32), sr)
    if rate and rate != sr:
        s = s.resample(rate, True)
        sr = rate
    s.write(
        os.path.join(OUT, name + '.ogg'), sr, aud.CHANNELS_MONO if ch == 1 else aud.CHANNELS_STEREO, aud.FORMAT_FLOAT32,
        aud.CONTAINER_OGG, aud.CODEC_VORBIS, kbps * 1000
    )

total = 0
def fx(m, sr, out):
        global total
        pk = np.abs(m).max() or 1
        on = np.nonzero(np.abs(m) > pk * 0.03)[0]
        start = max(0, on[0] - int(0.004 * sr))
        env = np.convolve(np.abs(m), np.ones(int(0.01 * sr)) / int(0.01 * sr), 'same')
        live = np.nonzero(env > pk * 0.004)[0]
        end = min(len(m), live[-1] + int(0.03 * sr)) if len(live) else len(m)
        # fade the cut tail
        y = m[start:end].copy()
        f = min(len(y), int(0.03 * sr))
        y[-f:] *= np.linspace(1, 0, f)
        # peak-level, gain capped
        y *= min(0.9 / pk, 10.0)
        # soften anything still clipping
        y = np.tanh(y * 1.1) / np.tanh(1.1) if np.abs(y).max() > 0.95 else y
        write(y[:, None], sr, out, 1, 80)
        total += 1
for name, clips in FX.items():
    for i, p in enumerate(clips, 1):
        x, sr = load(p, 1)
        fx(x[:, 0], sr, f'{name}_{i}')
    print('FX', name, len(clips))
COUNT = {k: len(v) for k, v in FX.items()}
for name, (p, st, ln) in SLICE.items():
    x, sr = load(p, 1)
    y = x[int(st * sr):int((st + ln) * sr), 0].copy()
    f = int(0.6 * sr)
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    y *= 0.9 / (np.abs(y).max() or 1)
    write(y[:, None], sr, f'{name}_1', 1, 64)
    COUNT[name] = 1
    total += 1
    print('SLICE', name)
# find each take: sound between silences, 0.25-1.8 s long; keep the n loudest, in order
for name, (p, n) in SPLIT.items():
    x, sr = load(p, 1)
    m = x[:, 0]
    w = int(0.02 * sr)
    e = np.sqrt(np.convolve(m ** 2, np.ones(w) / w, 'same'))
    on = e > e.max() * 0.08
    on = np.convolve(on.astype(np.float32), np.ones(int(0.15 * sr)), 'same') > 0   # bridge gaps under 0.15 s
    d = np.diff(np.concatenate([[0], on.astype(np.int8), [0]]))
    runs = list(zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]))
    runs = [(a0, b0) for a0, b0 in runs if 0.25 * sr <= b0 - a0 <= 1.8 * sr]
    best = sorted(sorted(runs, key=lambda r: -float((m[r[0]:r[1]] ** 2).mean()))[:n])
    for k, (a0, b0) in enumerate(best, 1):
        fx(m[max(0, a0 - int(0.03 * sr)):b0 + int(0.05 * sr)], sr, f'{name}_{k}')
    COUNT[name] = len(best)
    print('SPLIT', name, len(runs), 'takes found,', len(best), 'kept')
for name, (p, st, ln, target, ch, rate, kbps) in BEDS.items():
    x, sr = load(p, ch)
    X = int(min(2.0, ln * 0.1) * sr)
    a0 = int(st * sr)
    n = int(ln * sr)
    seg = x[a0:a0 + n + X].copy()
    # short sources: loop what there is
    if len(seg) < n + X:
        n = len(seg) - X
    # end faded into start
    y = seg[:n].copy()
    k = np.linspace(0, 1, X)[:, None]
    y[:X] = y[:X] * k + seg[n:n + X] * (1 - k)
    rms = np.sqrt((y ** 2).mean()) or 1
    y *= target / rms
    pk = np.abs(y).max()
    if pk > 0.9:
        y = np.tanh(y / pk * 1.2) / np.tanh(1.2) * 0.9
    write(y, sr, name, ch, kbps, rate)
    total += 1
    print('BED', name, '%.1f s' % (len(y) / sr))
import json
# what src/audio/sound.js loads
json.dump({'fx': COUNT, 'beds': list(BEDS)}, open(os.path.join(OUT, 'index.json'), 'w'))
print('DONE', total, 'files')
