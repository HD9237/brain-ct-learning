"""Patient-space geometry. LPS: +x left, +y posterior, +z superior."""
import numpy as np
import pydicom
from pydicom.pixels import apply_modality_lut

def inventory(paths):
    groups = {}
    skipped = 0
    for path in paths:
        try:
            d = pydicom.dcmread(path, stop_before_pixels=True)
            if d.Modality != 'CT' or int(getattr(d, 'NumberOfFrames', 1)) != 1:
                raise ValueError('Not classic single-frame CT')
            key = str(d.SeriesInstanceUID)
            groups.setdefault(key, []).append(path)
        except Exception:
            skipped += 1
    return groups, skipped

def load(paths):
    ds = [pydicom.dcmread(p) for p in paths]
    if len(ds) < 2:
        raise ValueError('至少需要两张单帧 CT。')
    first = ds[0]
    orient = np.array(first.ImageOrientationPatient, float)
    u, v = orient[:3], orient[3:]
    if not (np.isclose(np.linalg.norm(u), 1, atol=1e-4) and np.isclose(np.linalg.norm(v), 1, atol=1e-4) and abs(u @ v) < 1e-4):
        raise ValueError('无效方向矩阵。')
    normal = np.cross(u, v)
    if abs(normal[2]) < .9:
        raise ValueError('仅支持轴位或轻度倾斜轴位；请导出轴位序列。')
    spacing = np.array(first.PixelSpacing, float)
    if np.any(spacing <= 0):
        raise ValueError('无效像素间距。')
    for d in ds:
        if (d.Rows, d.Columns) != (first.Rows, first.Columns) or not np.allclose(d.ImageOrientationPatient, orient, atol=1e-4) or not np.allclose(d.PixelSpacing, spacing, atol=1e-4):
            raise ValueError('混合图像尺寸、方向或像素间距；请选择同一重建序列。')
        if getattr(d, 'FrameOfReferenceUID', None) != getattr(first, 'FrameOfReferenceUID', None):
            raise ValueError('混合坐标系。')
        if d.PhotometricInterpretation not in ('MONOCHROME1', 'MONOCHROME2'):
            raise ValueError('仅支持灰度 CT。')
    ds.sort(key=lambda d: np.array(d.ImagePositionPatient, float) @ normal)
    positions = np.array([d.ImagePositionPatient for d in ds], float)
    gaps = np.diff(positions @ normal)
    if np.any(gaps < .01):
        raise ValueError('存在重复切面；请分开不同重建/期相。')
    volume = np.stack([apply_modality_lut(d.pixel_array, d).astype(np.float32) for d in ds])
    warnings = []
    if not np.allclose(gaps, np.median(gaps), rtol=.1, atol=.1):
        warnings.append('层间距不均匀或存在缺层；显示保留实际位置，不插补。')
    if any(not hasattr(d, 'RescaleIntercept') or not hasattr(d, 'RescaleSlope') for d in ds):
        warnings.append('缺少 HU 转换参数，像素值不保证为 HU。')
    return dict(volume=volume, positions=positions, u=u, v=v, spacing=spacing, warnings=warnings)

def corners(data, k):
    rows, cols = data['volume'].shape[1:]
    p = data['positions'][k]
    a = data['u'] * data['spacing'][1] * (cols-1)
    b = data['v'] * data['spacing'][0] * (rows-1)
    return np.array([p, p+a, p+a+b, p+b])

def direction(vec):
    names = [('R','L'), ('A','P'), ('I','S')]
    return ''.join(names[i][int(vec[i]>0)] for i in np.argsort(-np.abs(vec)) if abs(vec[i])>.15)

def demo():
    # Synthetic phantom, no real patient data and no anatomical validity.
    z,y,x = np.mgrid[-60:81:4,-100:101:2,-80:81:2]
    r = (x/72)**2+(y/90)**2+(z/70)**2
    a = np.full(r.shape,-1000,dtype=np.float32)
    a[r<1.12]=900; a[r<1]=35
    a[((x/14)**2+(y/28)**2+(z/35)**2)<1]=8
    return dict(volume=a,positions=np.array([[-80,-100,t] for t in range(-60,81,4)]),u=np.array([1,0,0]),v=np.array([0,1,0]),spacing=np.array([2,2]),warnings=['合成几何测试体：不是人体 CT。'])
