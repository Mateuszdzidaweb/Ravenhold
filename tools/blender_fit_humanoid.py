# Fit a Meshy humanoid that has no rig onto the bandit's Meshy skeleton, so it plays the bandit's six clips (idle, walk,
# run,
# attack, hit, death) without spending credits on rigging or animation (our own Meshy skeleton warrior,
# "Emberclaw", for some of the restless dead).
# Also the Meshy community's armoured skeleton (Grave Knight) and hooded wraith: one FITS entry per model (joints, held
# items,
# the arm-free zone that keeps cloth off the forearms, and "skirt" for a robe that follows the hips). Run: blender -b -P
# this -- <name>.
# And seven more (cultist, pale priest, ogre brute, warlord, frost mage, zombie, skeleton archer): "turn" for a model
# made facing sideways,
# "upright" for a staff, club, torch or bow that keeps standing as it was held (moved with the hand, not turned),
# "floor" for a robe to the ground.
# The model stands in its own pose (arms down, a shield and a sword held in front); its joints are given by hand (JOINTS
# below,
# read off plots of the model's points, in its own metres with the feet at z = 0). Each part of the mesh is weighted to
# its
# nearest bones (shield and sword fixed to their hands), then bent bone by bone from the model's pose into the bandit's
# rest pose (each bone turned from its direction in the model to its direction in the bandit, about its own joint,
# blended by
# the weights), and bound to the bandit's skeleton in place of the bandit's body.
#
#   blender -b -P tools/blender_fit_humanoid.py -- <model.glb> <out.glb> <name>   (name: one of FITS below)
# The models are cut to about 9,000 triangles first (the Meshy files have one to two million).
import bpy, sys, os, math
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, NAME = os.path.abspath(argv[0]), os.path.abspath(argv[1]), argv[2]
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models', 'bandit.glb')

# Each model's settings (x: its left, y: its back (it faces -y), z: up; metres in its own size, feet at z = 0, centred
# on its
# bounding box across x and y). JOINTS are read off plots of the model's points. HELD: pieces carried in a hand (a
# shield, a
# sword), a test on x, y, z giving the vertices, and the hand that carries them whole. ARMFREE: (half width about the
# hips,
# height below which) the forearms and hands may not take the cloth and thighs beside the body.
def mirror(j):
    out = dict(j)
    for n, p in j.items():
        if n.startswith('Left'):
            out['Right' + n[4:]] = (-p[0], p[1], p[2])
    return out
FITS = {
  # our own Meshy skeleton warrior (round shield, sword hanging), the Bone Warden
  'skeleton_warden': {
    'joints': {
      'Hips': (0, 0.0, 0.98), 'Spine02': (0, 0.0, 1.08), 'Spine01': (0, 0.0, 1.2), 'Spine': (0, 0.0, 1.33), 'neck': (0, 0.01, 1.52), 'Head': (0, 0.0, 1.6), 'head_end': (0, 0.0, 1.87),
      'LeftUpLeg': (0.12, 0.0, 0.93), 'LeftLeg': (0.24, -0.02, 0.5), 'LeftFoot': (0.28, 0.0, 0.1), 'LeftToeBase': (0.31, -0.12, 0.03),
      'RightUpLeg': (-0.12, 0.0, 0.93), 'RightLeg': (-0.23, -0.02, 0.5), 'RightFoot': (-0.28, 0.0, 0.1), 'RightToeBase': (-0.3, -0.12, 0.03),
      'LeftShoulder': (0.05, 0.0, 1.47), 'LeftArm': (0.22, 0.0, 1.45), 'LeftForeArm': (0.3, -0.03, 1.18), 'LeftHand': (0.4, -0.12, 1.0),
      'RightShoulder': (-0.05, 0.0, 1.47), 'RightArm': (-0.22, 0.0, 1.45), 'RightForeArm': (-0.31, -0.03, 1.17), 'RightHand': (-0.4, -0.1, 0.9)},
    # the shield at the left side, turned 45 degrees: a thin dish along the line (0.2, -0.31) to (0.62, 0.16) seen from
    # above, and
    # the fist behind it; the sword hangs from the right fist, its tip at the right shin's height (its toes are below
    # 0.15 m)
    'held': [(lambda x, y, z: (lambda sd, sa: ((sd > -0.045) & (sd < 0.095) & (sa > -0.05) & (sa < 0.72) & (z > 0.6) & (z < 1.34))
                               | ((x > 0.27) & (x < 0.48) & (y > -0.13) & (y < 0.07) & (z > 0.84) & (z < 1.16)))(
                               (x - 0.2) * 0.746 - (y + 0.31) * 0.666, (x - 0.2) * 0.666 + (y + 0.31) * 0.746), 'LeftHand'),
             (lambda x, y, z: (x < -0.37) & (z > 0.15) & (z < 0.95), 'RightHand')],
    'armfree': (0.31, 1.12)},
  # Meshy community, CC0: "Esqueleto guerreiro", an armoured skeleton, longsword raised in the right hand, round shield
  # on the
  # left arm; the Grave Knight's body
  'skeleton_knight': {
    'joints': {
      'Hips': (0.1, 0.12, 0.95), 'Spine02': (0.1, 0.12, 1.05), 'Spine01': (0.1, 0.12, 1.17), 'Spine': (0.1, 0.12, 1.3), 'neck': (0.1, 0.12, 1.45), 'Head': (0.1, 0.1, 1.52), 'head_end': (0.1, 0.08, 1.68),
      'LeftUpLeg': (0.2, 0.12, 0.9), 'LeftLeg': (0.25, 0.1, 0.5), 'LeftFoot': (0.29, 0.18, 0.1), 'LeftToeBase': (0.31, 0.07, 0.02),
      'RightUpLeg': (0.0, 0.12, 0.9), 'RightLeg': (-0.06, 0.1, 0.5), 'RightFoot': (-0.09, 0.18, 0.1), 'RightToeBase': (-0.11, 0.07, 0.02),
      'LeftShoulder': (0.15, 0.12, 1.42), 'LeftArm': (0.27, 0.12, 1.4), 'LeftForeArm': (0.36, 0.08, 1.17), 'LeftHand': (0.37, -0.06, 0.93),
      'RightShoulder': (0.05, 0.12, 1.42), 'RightArm': (-0.06, 0.12, 1.4), 'RightForeArm': (-0.1, 0.14, 1.2), 'RightHand': (-0.28, -0.02, 1.08)},
    'held': [(lambda x, y, z: (x > 0.3) & (z > 0.7) & (z < 1.33) & ((x > 0.42) | (y < -0.03)), 'LeftHand'),
             (lambda x, y, z: (x < -0.33) & (z > 1.0), 'RightHand')],
    'armfree': (0.2, 1.0)},
  # Meshy community, CC0: "Tattered Hooded Skeletal Figure", a hooded wraith in a long robe, clawed hands hanging
  'wraith': {
    'joints': mirror({
      'Hips': (0, 0.03, 0.95), 'Spine02': (0, 0.03, 1.05), 'Spine01': (0, 0.02, 1.18), 'Spine': (0, 0.0, 1.32), 'neck': (0, -0.02, 1.48), 'Head': (0, -0.04, 1.56), 'head_end': (0, -0.05, 1.85),
      'LeftUpLeg': (0.11, 0.03, 0.9), 'LeftLeg': (0.16, 0.0, 0.5), 'LeftFoot': (0.19, 0.12, 0.1), 'LeftToeBase': (0.2, -0.08, 0.02),
      'LeftShoulder': (0.06, 0.0, 1.45), 'LeftArm': (0.24, 0.0, 1.43), 'LeftForeArm': (0.34, 0.01, 1.1), 'LeftHand': (0.33, -0.08, 0.66)}),
    'held': [], 'armfree': (0.24, 1.0), 'skirt': 0.07},
  # Meshy community, CC0: "Pale Ghoul in Tattered Rags", a ghoul in a deep lunge (right foot forward, left knee near the
  # ground,
  # right claw raised); straightened by the fit into the bandit's stance, so it walks upright
  'ghoul': {
    'joints': {
      'Hips': (0, 0.15, 0.78), 'Spine02': (0, 0.08, 0.92), 'Spine01': (0, 0.0, 1.08), 'Spine': (0.02, -0.1, 1.22), 'neck': (0.04, -0.28, 1.4), 'Head': (0.05, -0.38, 1.47), 'head_end': (0.05, -0.5, 1.68),
      'LeftUpLeg': (0.12, 0.2, 0.72), 'LeftLeg': (0.3, -0.05, 0.12), 'LeftFoot': (0.5, 0.55, 0.1), 'LeftToeBase': (0.55, 0.72, 0.03),
      'RightUpLeg': (-0.12, 0.1, 0.75), 'RightLeg': (-0.5, -0.4, 0.6), 'RightFoot': (-0.6, -0.5, 0.12), 'RightToeBase': (-0.62, -0.7, 0.03),
      'LeftShoulder': (0.08, -0.15, 1.35), 'LeftArm': (0.25, -0.12, 1.33), 'LeftForeArm': (0.55, -0.05, 1.15), 'LeftHand': (0.72, -0.02, 0.82),
      'RightShoulder': (-0.04, -0.17, 1.35), 'RightArm': (-0.2, -0.2, 1.32), 'RightForeArm': (-0.45, -0.35, 1.2), 'RightHand': (-0.65, -0.65, 1.02)},
    'held': [], 'armfree': (0.25, 0.9), 'skirt': 0.08},
  # ---- ("Do all seven") Meshy community, all CC0: bodies for the enemies that wore a tinted bandit, and two new undead
  # "Gaunt Tattered Wanderer": a rotting zombie in rags, made in a T-pose (the easiest kind to fit)
  'zombie': {
    'joints': mirror({
      'Hips': (0, 0.02, 0.98), 'Spine02': (0, 0.02, 1.08), 'Spine01': (0, 0.02, 1.2), 'Spine': (0, 0.02, 1.33), 'neck': (0, 0.02, 1.57), 'Head': (0, 0.01, 1.65), 'head_end': (0, 0.0, 1.88),
      'LeftUpLeg': (0.1, 0.02, 0.92), 'LeftLeg': (0.11, 0.0, 0.5), 'LeftFoot': (0.12, 0.03, 0.1), 'LeftToeBase': (0.12, -0.12, 0.03),
      'LeftShoulder': (0.06, 0.02, 1.5), 'LeftArm': (0.18, 0.02, 1.5), 'LeftForeArm': (0.47, 0.02, 1.47), 'LeftHand': (0.74, 0.0, 1.43)}),
    'held': [], 'armfree': (0.1, 0.5), 'skirt': 0.09},
  # "Hooded Cultist with Flaming Torch": the Hollow Cultist; a torch held up in the left hand, a sickle hanging from the
  # right
  'cultist': {
    'joints': {
      'Hips': (0, 0.03, 0.95), 'Spine02': (0, 0.03, 1.05), 'Spine01': (0, 0.03, 1.18), 'Spine': (0, 0.03, 1.32), 'neck': (0, 0.03, 1.53), 'Head': (0, 0.01, 1.61), 'head_end': (0, 0.0, 1.85),
      'LeftUpLeg': (0.11, 0.03, 0.9), 'LeftLeg': (0.12, 0.02, 0.5), 'LeftFoot': (0.13, 0.05, 0.1), 'LeftToeBase': (0.13, -0.12, 0.03),
      'RightUpLeg': (-0.11, 0.03, 0.9), 'RightLeg': (-0.13, 0.02, 0.5), 'RightFoot': (-0.15, 0.05, 0.1), 'RightToeBase': (-0.16, -0.12, 0.03),
      'LeftShoulder': (0.06, 0.04, 1.47), 'LeftArm': (0.2, 0.05, 1.45), 'LeftForeArm': (0.3, 0.06, 1.13), 'LeftHand': (0.3, -0.12, 1.22),
      'RightShoulder': (-0.06, 0.04, 1.47), 'RightArm': (-0.2, 0.05, 1.45), 'RightForeArm': (-0.32, 0.05, 1.15), 'RightHand': (-0.38, -0.03, 0.9)},
    'held': [(lambda x, y, z: (x > 0.2) & (z > 1.0) & (y < -0.08), 'LeftHand', 'upright')],
    'armfree': (0.3, 1.0), 'skirt': 0.08},
  # "Hooded Priest in White Robes": the Pale Cultists and the Pale Herald; a faceless white hood, a tall staff in the
  # right hand
  'pale_priest': {
    'joints': {
      'Hips': (0, -0.02, 0.95), 'Spine02': (0, -0.02, 1.05), 'Spine01': (0, -0.02, 1.18), 'Spine': (0, -0.03, 1.32), 'neck': (0, -0.04, 1.54), 'Head': (0, -0.05, 1.62), 'head_end': (0, -0.05, 1.83),
      'LeftUpLeg': (0.1, -0.02, 0.9), 'LeftLeg': (0.12, -0.02, 0.5), 'LeftFoot': (0.13, 0.0, 0.1), 'LeftToeBase': (0.14, -0.15, 0.03),
      'RightUpLeg': (-0.1, -0.02, 0.9), 'RightLeg': (-0.12, -0.02, 0.5), 'RightFoot': (-0.13, 0.0, 0.1), 'RightToeBase': (-0.14, -0.15, 0.03),
      'LeftShoulder': (0.06, -0.02, 1.47), 'LeftArm': (0.18, -0.01, 1.43), 'LeftForeArm': (0.33, 0.0, 1.1), 'LeftHand': (0.5, -0.03, 0.86),
      'RightShoulder': (-0.06, -0.02, 1.47), 'RightArm': (-0.18, -0.02, 1.43), 'RightForeArm': (-0.3, -0.12, 1.16), 'RightHand': (-0.41, -0.36, 1.2)},
    'held': [(lambda x, y, z: (x < -0.34) & (y < -0.28), 'RightHand', 'upright')],
    'armfree': (0.3, 1.0), 'skirt': 0.08, 'floor': True},
  # "Ogre Sentinel" (Mumut Gart): the Hollow Brute; hunched, both fists on a great club standing upright before it (the
  # club goes to
  # the right hand, so it swings it one-handed)
  'brute': {
    'joints': mirror({
      'Hips': (0, 0.12, 1.0), 'Spine02': (0, 0.1, 1.12), 'Spine01': (0, 0.07, 1.25), 'Spine': (0, 0.03, 1.4), 'neck': (0, -0.05, 1.62), 'Head': (0, -0.1, 1.68), 'head_end': (0, -0.12, 1.9),
      'LeftUpLeg': (0.17, 0.12, 0.92), 'LeftLeg': (0.28, 0.08, 0.5), 'LeftFoot': (0.34, 0.1, 0.1), 'LeftToeBase': (0.36, -0.12, 0.03),
      'LeftShoulder': (0.15, 0.05, 1.62), 'LeftArm': (0.42, 0.05, 1.55), 'LeftForeArm': (0.44, -0.15, 1.25), 'LeftHand': (0.1, -0.36, 1.38)}),
    'held': [(lambda x, y, z: (y < -0.18) & (z < 1.15) & (np.abs(x) < 0.2), 'RightHand', 'upright')],
    'armfree': (0.3, 1.0), 'skirt': 0.1},
  # "Grim Skullforged Warlord": Warlord Brannoc; skull-strewn black armour, a cloak, an axe hung at his belt (it stays
  # with his hips)
  'warlord': {
    'joints': {
      'Hips': (0.12, 0.1, 0.98), 'Spine02': (0.12, 0.1, 1.08), 'Spine01': (0.13, 0.1, 1.2), 'Spine': (0.14, 0.1, 1.33), 'neck': (0.15, 0.08, 1.6), 'Head': (0.17, 0.07, 1.68), 'head_end': (0.18, 0.06, 1.9),
      'LeftUpLeg': (0.25, 0.1, 0.92), 'LeftLeg': (0.38, 0.1, 0.5), 'LeftFoot': (0.45, 0.15, 0.1), 'LeftToeBase': (0.47, -0.05, 0.03),
      'RightUpLeg': (0.0, 0.1, 0.92), 'RightLeg': (-0.05, 0.1, 0.5), 'RightFoot': (-0.07, 0.12, 0.1), 'RightToeBase': (-0.08, -0.12, 0.03),
      'LeftShoulder': (0.2, 0.1, 1.55), 'LeftArm': (0.4, 0.1, 1.5), 'LeftForeArm': (0.55, 0.12, 1.15), 'LeftHand': (0.6, 0.1, 0.85),
      'RightShoulder': (0.04, 0.1, 1.55), 'RightArm': (-0.15, 0.1, 1.5), 'RightForeArm': (-0.28, 0.05, 1.15), 'RightHand': (-0.32, 0.0, 0.88)},
    'held': [(lambda x, y, z: (x > 0.15) & (x < 0.45) & (y < -0.2) & (z > 0.35) & (z < 0.9), 'Hips')],
    'armfree': (0.33, 1.0), 'skirt': 0.1},
  # "Frostbound Wanderer": the Rime Caster; hooded, a pack on his back, an ice-crystal staff in the left hand (made
  # facing -x)
  'rime_caster': {
    'turn': 90,
    'joints': {
      'Hips': (0, 0.05, 0.95), 'Spine02': (0, 0.05, 1.05), 'Spine01': (0, 0.04, 1.18), 'Spine': (0, 0.02, 1.32), 'neck': (0, -0.02, 1.52), 'Head': (0, -0.06, 1.6), 'head_end': (0, -0.07, 1.8),
      'LeftUpLeg': (0.1, 0.07, 0.9), 'LeftLeg': (0.16, 0.2, 0.5), 'LeftFoot': (0.18, 0.25, 0.1), 'LeftToeBase': (0.19, 0.08, 0.02),
      'RightUpLeg': (-0.1, 0.03, 0.9), 'RightLeg': (-0.13, -0.02, 0.5), 'RightFoot': (-0.1, -0.0, 0.1), 'RightToeBase': (-0.09, -0.2, 0.02),
      'LeftShoulder': (0.06, 0.02, 1.47), 'LeftArm': (0.22, 0.02, 1.45), 'LeftForeArm': (0.3, -0.12, 1.15), 'LeftHand': (0.25, -0.42, 1.15),
      'RightShoulder': (-0.06, 0.02, 1.47), 'RightArm': (-0.22, 0.03, 1.45), 'RightForeArm': (-0.32, 0.0, 1.2), 'RightHand': (-0.3, -0.06, 0.98)},
    'held': [(lambda x, y, z: (y < -0.36) & (x > 0.12) & (x < 0.4), 'LeftHand', 'upright')],
    'armfree': (0.28, 1.0), 'skirt': 0.08, 'floor': True},
  # "Archer Skeleton": a hooded skeleton archer in rags, a quiver on his back, the bow held low across him in the left
  # hand
  'skeleton_archer': {
    'joints': {
      'Hips': (-0.13, 0.05, 0.98), 'Spine02': (-0.14, 0.05, 1.08), 'Spine01': (-0.15, 0.05, 1.2), 'Spine': (-0.16, 0.05, 1.33), 'neck': (-0.18, 0.05, 1.55), 'Head': (-0.2, 0.03, 1.65), 'head_end': (-0.22, 0.02, 1.87),
      'LeftUpLeg': (-0.03, 0.05, 0.92), 'LeftLeg': (0.04, 0.0, 0.5), 'LeftFoot': (0.08, -0.05, 0.1), 'LeftToeBase': (0.11, -0.25, 0.02),
      'RightUpLeg': (-0.23, 0.05, 0.92), 'RightLeg': (-0.3, 0.07, 0.5), 'RightFoot': (-0.33, 0.1, 0.1), 'RightToeBase': (-0.35, -0.08, 0.02),
      'LeftShoulder': (-0.08, 0.05, 1.5), 'LeftArm': (0.05, 0.05, 1.48), 'LeftForeArm': (0.15, 0.0, 1.18), 'LeftHand': (0.2, -0.15, 0.93),
      'RightShoulder': (-0.28, 0.05, 1.5), 'RightArm': (-0.4, 0.05, 1.47), 'RightForeArm': (-0.5, 0.0, 1.15), 'RightHand': (-0.53, -0.08, 0.85)},
    'held': [(lambda x, y, z: ((x > 0.26) & (z > 0.95)) | ((x < -0.56) & (z < 0.8)) | ((y < -0.22) & (z > 0.45) & (z < 1.0)), 'LeftHand', 'upright')],
    'armfree': (0.28, 0.98), 'skirt': 0.08},
  # "Voidstorm Sentinel": a hooded figure in black armour veined with blue light, a long tattered cloak to the ground,
  # arms at
  # its sides, nothing in its hands (a townsperson, the Sentinel by the market)
  # Meshy community: "Candle Guardian Wraith", a hooded reaper floating on violet flame, a scythe in its right hand; the
  # Candlewarden, a boss at the ruined shrine
  'candle_wraith': {
    'joints': dict(mirror({
      'Hips': (0, 0.02, 0.95), 'Spine02': (0, 0.02, 1.05), 'Spine01': (0, 0.01, 1.18), 'Spine': (0, 0.0, 1.32), 'neck': (0, -0.02, 1.48), 'Head': (0, -0.04, 1.56), 'head_end': (0, -0.05, 1.76),
      'LeftUpLeg': (0.1, 0.02, 0.9), 'LeftLeg': (0.12, 0.0, 0.5), 'LeftFoot': (0.12, 0.02, 0.1), 'LeftToeBase': (0.13, -0.12, 0.03),
      'LeftShoulder': (0.06, 0.0, 1.45), 'LeftArm': (0.22, 0.0, 1.42), 'LeftForeArm': (0.33, -0.05, 0.98), 'LeftHand': (0.4, -0.12, 0.6)}),
      **{'RightForeArm': (-0.24, -0.06, 1.22), 'RightHand': (-0.17, -0.14, 1.2)}),
    'held': [(lambda x, y, z: (x < -0.22) | ((y < -0.2) & (x < 0.02)) | ((x < -0.08) & (z > 1.76)), 'RightHand', 'upright')],
    'armfree': (0.22, 1.0), 'skirt': 0.08},
  'sentinel': {
    'joints': mirror({
      'Hips': (0, 0.0, 0.95), 'Spine02': (0, 0.0, 1.05), 'Spine01': (0, 0.0, 1.18), 'Spine': (0, 0.0, 1.32), 'neck': (0, -0.03, 1.55), 'Head': (0, -0.06, 1.63), 'head_end': (0, -0.08, 1.86),
      'LeftUpLeg': (0.1, 0.0, 0.9), 'LeftLeg': (0.12, 0.0, 0.5), 'LeftFoot': (0.13, 0.03, 0.1), 'LeftToeBase': (0.14, -0.14, 0.03),
      'LeftShoulder': (0.07, 0.0, 1.48), 'LeftArm': (0.22, 0.0, 1.46), 'LeftForeArm': (0.3, 0.0, 1.16), 'LeftHand': (0.33, -0.02, 0.9)}),
    'held': [],
    'armfree': (0.3, 1.0), 'skirt': 0.08, 'floor': True},
}
CFG = FITS[NAME]
JOINTS = CFG['joints']
# each weighting bone's segment: from its joint to the next one (or a point past its end)
SEG = {'Hips': 'Spine02', 'Spine02': 'Spine01', 'Spine01': 'Spine', 'Spine': 'neck', 'neck': 'Head', 'Head': 'head_end'}
for sd in ('Left', 'Right'):
    SEG.update({sd + 'UpLeg': sd + 'Leg', sd + 'Leg': sd + 'Foot', sd + 'Foot': sd + 'ToeBase', sd + 'ToeBase': None,
                sd + 'Shoulder': sd + 'Arm', sd + 'Arm': sd + 'ForeArm', sd + 'ForeArm': sd + 'Hand', sd + 'Hand': None})
# (the model scaled to the bandit's size first: the game sets its height from public/models/index.json anyway)
HEIGHT = 1.76

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=BASE)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm)
for o in list(bpy.data.objects):
    if o not in (arm, body):
        bpy.data.objects.remove(o, do_unlink=True)
bpy.context.view_layer.update()
# the bandit's rest joints, world metres
R = {b.name: np.array(arm.matrix_world @ b.head_local) for b in arm.data.bones}
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=SRC)
src = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
bpy.context.view_layer.update()
V = np.array([tuple(src.matrix_world @ v.co) for v in src.data.vertices])
# (a model made facing +x or -x: turned about the vertical to face -y first, degrees anticlockwise)
if CFG.get('turn'):
    c_, s_ = math.cos(math.radians(CFG['turn'])), math.sin(math.radians(CFG['turn']))
    V[:, :2] = V[:, :2] @ np.array([[c_, s_], [-s_, c_]])
V[:, :2] -= (V[:, :2].max(0) + V[:, :2].min(0)) / 2
V[:, 2] -= V[:, 2].min()
k = HEIGHT / V[:, 2].max()
V *= k
P = {n: np.array(p) * k for n, p in JOINTS.items()}

def end_of(n, joints):
    nx = SEG[n]
    if nx: return joints[nx]
    a = joints[n]
    if 'Toe' in n: return a + np.array([0, -0.08, -0.01])
    fore = joints[n.replace('Hand', 'ForeArm')]
    d = a - fore
    return a + d / np.linalg.norm(d) * 0.12
bones = list(SEG)
A = np.array([P[n] for n in bones])
B = np.array([end_of(n, P) for n in bones])
# distance from every vertex to every bone segment
AB = B - A
t = np.clip(np.einsum('vbk,bk->vb', V[:, None, :] - A[None], AB) / np.einsum('bk,bk->b', AB, AB)[None], 0, 1)
D = np.linalg.norm(V[:, None, :] - (A[None] + t[..., None] * AB[None]), axis=2)
# the two nearest bones, the nearer far stronger
W = 1 / np.maximum(D, 0.01) ** 6
W[D > np.sort(D, 1)[:, [1]] + 1e-9] = 0
# the arms hang beside the hips: keep the forearms and hands off the cloth and the thighs beside the torso
xm, zm = np.abs(V[:, 0] / k - JOINTS['Hips'][0]), V[:, 2] / k
arm_i = [bones.index(sd + b) for sd in ('Left', 'Right') for b in ('ForeArm', 'Hand')]
near = (xm < CFG['armfree'][0]) & (zm < CFG['armfree'][1])
if near.any():
    D2 = D[near].copy()
    D2[:, arm_i] = 9
    W2 = 1 / np.maximum(D2, 0.01) ** 6
    W2[D2 > np.sort(D2, 1)[:, [1]] + 1e-9] = 0
    W[near] = W2
W /= W.sum(1, keepdims=True)
# a long robe or skirt (SKIRT: the leg's own thickness, metres): cloth below the hips away from the legs follows the
# hips
# more the farther it hangs from them, so it swings as one piece instead of tearing between the two legs
if CFG.get('skirt'):
    # ("floor": a robe down to the ground; its hem follows the hips too, and only the feet keep to the feet)
    legs = [bones.index(sd + b) for sd in ('Left', 'Right') for b in (('UpLeg', 'Leg', 'Foot', 'ToeBase') if CFG.get('floor') else ('UpLeg', 'Leg'))]
    dl = D[:, legs].min(1) / k
    f = np.clip((dl - CFG['skirt']) / 0.12, 0, 0.9 if CFG.get('floor') else 0.75)
    f[(V[:, 2] / k > JOINTS['Hips'][2]) | ((V[:, 2] / k < 0.12) & (not CFG.get('floor')))] = 0
    W *= (1 - f)[:, None]
    W[:, bones.index('Hips')] += f
    print('FIT skirt', int((f > 0.05).sum()), 'verts')
x, y, z = V[:, 0] / k, V[:, 1] / k, V[:, 2] / k   # (the tests in the model's own metres)
# whole pieces: a connected piece of the mesh mostly inside the shield (or sword) goes with it entirely, or a piece cut
# by the
# selection is torn into a stretched sheet when the arm moves
import bmesh
bm = bmesh.new()
bm.from_mesh(src.data)
bm.verts.ensure_lookup_table()
piece = np.full(len(V), -1)
n_p = 0
for v0 in bm.verts:
    if piece[v0.index] >= 0: continue
    st = [v0]
    piece[v0.index] = n_p
    while st:
        a_ = st.pop()
        for e in a_.link_edges:
            b_ = e.other_vert(a_)
            if piece[b_.index] < 0:
                piece[b_.index] = n_p
                st.append(b_)
    n_p += 1
bm.free()
def whole(mask):
    share = np.bincount(piece, weights=mask.astype(float), minlength=n_p) / np.bincount(piece, minlength=n_p)
    mixed = [
        (int(c), round(float(share[i]), 2)) for i,
        c in enumerate(np.bincount(piece, minlength=n_p)) if 0.02 < share[i] < 0.98 and c > 30
    ]
    if mixed:
        print('FIT mixed pieces (verts, share)', mixed[:12])
    return share[piece] >= 0.5
taken = np.zeros(len(V), bool)
upright = []
for test, hand, *opt in CFG['held']:
    m = whole(test(x, y, z)) & ~taken
    taken |= m
    W[m] = 0
    W[m, bones.index(hand)] = 1
    print('FIT held by', hand, int(m.sum()))
    # (a staff, a club, a torch: moved to the hand as it stands, not turned with the hand)
    if 'upright' in opt:
        upright.append((m, hand))
print('FIT verts', len(V))

# bend into the bandit's rest pose: per bone, turn its direction in the model onto its direction in the bandit, about
# its joint
def rot(a, b):
    a = a / np.linalg.norm(a)
    b = b / np.linalg.norm(b)
    v = np.cross(a, b)
    c = float(np.dot(a, b))
    if c < -0.999: return -np.eye(3)
    vx = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + vx + vx @ vx / (1 + c)
out = np.zeros_like(V)
for i, n in enumerate(bones):
    w = W[:, i]
    if not w.any(): continue
    M = rot(end_of(n, P) - P[n], end_of(n, R) - R[n])
    out += w[:, None] * ((V - P[n]) @ M.T + R[n])
for m, hand in upright:
    out[m] = V[m] - P[hand] + R[hand]
# the new body in the bandit's place
me = src.data
inv = np.array(body.matrix_world.inverted())
loc = (np.c_[out, np.ones(len(out))] @ inv.T)[:, :3]
for v, p in zip(me.vertices, loc):
    v.co = Vector(p)
body.vertex_groups.clear()
old = body.data
body.data = me
bpy.data.meshes.remove(old)
body.name = NAME
bpy.data.objects.remove(src, do_unlink=True)
for n in bones:
    body.vertex_groups.new(name=n)
for vi in range(len(V)):
    for i in np.nonzero(W[vi] > 0.01)[0]:
        body.vertex_groups[i].add([vi], float(W[vi, i]), 'REPLACE')
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_apply=False, export_animations=True,
                          export_animation_mode='ACTIONS', export_skins=True, export_image_format='WEBP', export_image_quality=82,
                          export_def_bones=False, export_optimize_animation_size=True)
print(
    'FIT', NAME, len(me.polygons), 'tris', round(os.path.getsize(OUT) / 1024), 'kb', [a.name for a in bpy.data.actions]
)
