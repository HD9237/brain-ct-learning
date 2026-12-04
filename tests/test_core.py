import tempfile
import unittest
from pathlib import Path
import numpy as np
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, CTImageStorage, generate_uid
from core import load, corners, inventory, direction

class GeometryTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.paths=[]
        uid=generate_uid(); frame=generate_uid()
        for z in [10,0,5]:
            meta=FileMetaDataset(); meta.TransferSyntaxUID=ExplicitVRLittleEndian
            meta.MediaStorageSOPClassUID=CTImageStorage; meta.MediaStorageSOPInstanceUID=generate_uid()
            path=Path(self.tmp.name)/f'{z}.dcm'
            d=FileDataset(str(path),{},file_meta=meta,preamble=b'\0'*128)
            d.SOPClassUID=CTImageStorage; d.SOPInstanceUID=meta.MediaStorageSOPInstanceUID
            d.Modality='CT'; d.SeriesInstanceUID=uid; d.FrameOfReferenceUID=frame
            d.Rows=3; d.Columns=4; d.ImageOrientationPatient=[1,0,0,0,1,0]
            d.ImagePositionPatient=[20,30,z]; d.PixelSpacing=[2,3]
            d.SamplesPerPixel=1; d.PhotometricInterpretation='MONOCHROME2'
            d.BitsAllocated=16; d.BitsStored=16; d.HighBit=15; d.PixelRepresentation=1
            d.RescaleSlope=2; d.RescaleIntercept=-1000
            d.PixelData=np.full((3,4),600,dtype=np.int16).tobytes()
            d.save_as(path,enforce_file_format=True); self.paths.append(path)
    def tearDown(self): self.tmp.cleanup()
    def test_sort_hu_and_coordinates(self):
        d=load(self.paths)
        np.testing.assert_allclose(d['positions'][:,2],[0,5,10])
        self.assertEqual(float(d['volume'][0,0,0]),200)
        np.testing.assert_allclose(corners(d,1),[[20,30,5],[29,30,5],[29,34,5],[20,34,5]])
        self.assertEqual(direction(-d['u']),'R'); self.assertEqual(direction(-d['v']),'A')
    def test_duplicate_rejected(self):
        with self.assertRaises(ValueError): load(self.paths+[self.paths[0]])
    def test_inventory(self):
        groups,skip=inventory(self.paths)
        self.assertEqual(len(groups),1); self.assertEqual(skip,0)
    def test_non_axial_rejected(self):
        import pydicom
        for p in self.paths:
            d=pydicom.dcmread(p); d.ImageOrientationPatient=[0,1,0,0,0,1]; d.save_as(p,enforce_file_format=True)
        with self.assertRaises(ValueError): load(self.paths)

if __name__=='__main__': unittest.main()
