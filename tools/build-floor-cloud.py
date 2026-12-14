"""Place the first 20 seconds of the November 29 indoor scan on the FL1 plan, for the floor model.

Reads only files this site already publishes:
  ll2-assets/outdoor-20261129/cloud.json   the walk and the scale of the point file
  ll2-assets/outdoor-20261129/zoe.bin      Phone A's points (int16 x, y, z in steps of stepM, then r, g, b)
  ll2-assets/outdoor-20261129/replay.json  where the app put each moment on the plan before any correction

The placement is the one the floor model already uses for its green floor patches: the entrance position
and heading the app estimated at the south door, then the phone's own motion. Nothing is fitted to the walls.

Writes ll2-assets/floor-cloud.bin: per point int16 x, y, height in sixteenths of a plan pixel, then r, g, b.
Run from the site root:  python3 tools/build-floor-cloud.py
"""
import json
import numpy as np

SRC = 'll2-assets/outdoor-20261129/'
PX_PER_M = 5.625          # the plan scale the floor model uses
DOOR_T, END_T = 446.65, 470.94   # estimated door line, and 20 s after the entrance was confirmed
REACH_M = 5.0             # keep points this close to the walked path
CEILING_M = 2.2           # drop what is above head height so the floor stays visible from above

cloud = json.load(open(SRC + 'cloud.json'))['devices'][0]
times, path = np.array(cloud['trajectoryTimeS']), np.array(cloud['trajectory'])
raw = np.frombuffer(open(SRC + 'zoe.bin', 'rb').read(), dtype=np.dtype([('p', '<i2', 3), ('c', 'u1', 3)]))
points = raw['p'] * cloud['stepM']

# plan position = scale * R * (x, z) + t, from the moments where both are recorded
pairs = [e for e in json.load(open(SRC + 'replay.json'))['trajectory'] if e['rawXY'] and e['localXZ'] and e['t'] <= END_T]
t = np.array([e['t'] for e in pairs])
local = np.c_[np.interp(t, times, path[:, 0]), np.interp(t, times, path[:, 2])]
plan = np.array([e['rawXY'] for e in pairs])
u, _, vt = np.linalg.svd((local - local.mean(0)).T @ (plan - plan.mean(0)))
rot = vt.T @ u.T
assert np.linalg.det(rot) > 0
shift = plan.mean(0) - PX_PER_M * rot @ local.mean(0)
miss = np.linalg.norm(PX_PER_M * local @ rot.T + shift - plan, axis=1) / PX_PER_M
print('placement: %d moments, worst miss %.3f m' % (len(t), miss.max()))

walked = path[(times >= DOOR_T) & (times <= END_T)][:, [0, 2]]
near = np.min(np.linalg.norm(points[:, None, [0, 2]] - walked[None], axis=2), axis=1) < REACH_M
kept, colour = points[near], raw['c'][near]
floor = np.percentile(kept[:, 1], 3)
height = kept[:, 1] - floor
low = height < CEILING_M
kept, colour, height = kept[low], colour[low], height[low]
order = np.argsort(height)          # low points first, so higher ones are drawn over them
xy = PX_PER_M * kept[order][:, [0, 2]] @ rot.T + shift
out = np.zeros(len(order), dtype=np.dtype([('p', '<i2', 3), ('c', 'u1', 3)]))
out['p'] = np.round(np.c_[xy, height[order] * PX_PER_M] * 16)
out['c'] = colour[order]
out.tofile('ll2-assets/floor-cloud.bin')
print('%d points, floor at %.2f m, %d bytes' % (len(out), floor, out.nbytes))
