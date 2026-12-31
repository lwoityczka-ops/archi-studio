"""Independent BCF 2.1 fixture validator (lxml, Pillow, IfcOpenShell).
Run against the coordination browser test output and source fixture directory.
Official schemas are fetched separately at the pinned release commit; no network is used.
"""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
from zipfile import ZipFile

import ifcopenshell
import ifcopenshell.geom
import ifcopenshell.util.shape
from lxml import etree
from PIL import Image

SCHEMA_COMMIT = "92fdcf4bfaa8f0576e7562730f341fc7781e2065"
BLOBS = {
    "markup": "037464ee8f6726f1c8ef08fb900a06090fa1d5e6",
    "visinfo": "17f47358273ad998449b0a1090c1fa1749db2351",
    "version": "55cbd2be900f0b8b9f9c246e6705a9066681b64c",
}


def digest(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def validate(directory, fixtures, schemas):
    parser = etree.XMLParser(resolve_entities=False, no_network=True)
    validators = {}
    for name, expected in BLOBS.items():
        data = (schemas / f"{name}.xsd").read_bytes()
        assert digest(data) == expected, f"Official {name} schema hash mismatch"
        validators[name] = etree.XMLSchema(etree.fromstring(data, parser))

    def xml(archive, path, schema):
        root = etree.fromstring(archive.read(path), parser)
        validators[schema].assertValid(root)
        return root

    issues = json.loads((directory / "issues.json").read_text())["issues"]
    eligible = [issue for issue in issues if issue["view"]]
    assert len(issues) == 3 and len(eligible) == 2
    sources = {}
    for side in ("prior", "current"):
        path = fixtures / f"{side}.ifc"
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        assert all(issue["source"][side]["sha256"] == sha for issue in issues)
        sources[side] = ifcopenshell.open(str(path))
    settings = ifcopenshell.geom.settings()
    settings.set("use-world-coords", True)
    evidence = []
    expected_paths = {"bcf.version"}
    with ZipFile(directory / "coordination.bcf") as archive:
        assert archive.testzip() is None
        assert xml(archive, "bcf.version", "version").get("VersionId") == "2.1"
        for issue in eligible:
            guid, side, view = issue["guid"], issue["side"], issue["view"]
            paths = {key: f"{guid}/{name}" for key, name in (
                ("markup", "markup.bcf"), ("visinfo", "viewpoint.bcfv"), ("png", "snapshot.png"))}
            expected_paths.update(paths.values())
            markup = xml(archive, paths["markup"], "markup")
            visibility = xml(archive, paths["visinfo"], "visinfo")
            assert markup.find("Topic").get("Guid") == guid
            assert markup.findtext("Topic/Title") == issue["title"]
            assert markup.findtext("Header/File/Filename") == issue["source"][side]["filename"]
            description = markup.findtext("Topic/Description")
            assert all(issue["source"][s]["sha256"] in description for s in sources)
            assert markup.find("Viewpoints").get("Guid") == visibility.get("Guid") == view["guid"]
            assert markup.findtext("Viewpoints/Viewpoint") == "viewpoint.bcfv"
            assert markup.findtext("Viewpoints/Snapshot") == "snapshot.png"
            components = visibility.findall("Components/Selection/Component")
            assert len(components) == 1
            component = components[0].get("IfcGuid")
            assert component == issue["evidence"]["guid"]
            product = sources[side].by_guid(component)
            assert product.id() == issue["evidence"][side]["stepId"]
            shape = ifcopenshell.geom.create_shape(settings, product)
            vertices = ifcopenshell.util.shape.get_vertices(shape.geometry)
            center = (vertices.min(axis=0) + vertices.max(axis=0)) / 2
            camera = visibility.find("PerspectiveCamera")

            def vector(name):
                return tuple(float(camera.findtext(f"{name}/{axis}")) for axis in "XYZ")

            location = vector("CameraViewPoint")
            direction = vector("CameraDirection")
            up = vector("CameraUpVector")
            assert abs(math.hypot(*direction) - 1) < 1e-9
            assert abs(math.hypot(*up) - 1) < 1e-9
            assert abs(sum(a*b for a, b in zip(direction, up))) < 1e-9
            delta = tuple(float(c) - p for c, p in zip(center, location))
            alignment = sum(a*b for a, b in zip(delta, direction)) / math.hypot(*delta)
            assert alignment > 0.999999, (side, component, center, alignment)
            assert float(camera.findtext("FieldOfView")) == 50
            data = archive.read(paths["png"])
            assert len(data) == view["pngBytes"]
            with Image.open(io.BytesIO(data)) as image:
                image.verify()
            with Image.open(io.BytesIO(data)) as image:
                assert image.format == "PNG" and image.size == (768, 768)
                pixels = image.convert("RGB").getcolors(768 * 768)
                assert pixels is not None
                assert len(pixels) > 16
                assert 768 * 768 - max(n for n, _ in pixels) > 1000
                evidence.append({
                    "source": side, "component": component, "step_id": product.id(),
                    "source_sha256_verified": True, "camera_aim_cosine": alignment,
                    "model_center_ifc_metres": center.tolist(), "horizontal_fov_deg": 50,
                    "snapshot_size": list(image.size), "snapshot_bytes": len(data),
                    "distinct_snapshot_colors": len(pixels),
                })
        assert len(archive.namelist()) == len(expected_paths)
        assert set(archive.namelist()) == expected_paths
    return {"bcf_version": "2.1", "official_schema_commit": SCHEMA_COMMIT,
            "schema_blob_sha_verified": BLOBS, "xsd_documents_validated": 1 + 2 * len(evidence),
            "zip_crc_and_paths_verified": True, "independent_geometry_engine": ifcopenshell.version,
            "topics": evidence, "text_only_excluded": len(issues) - len(eligible),
            "desktop_application_import_tested": False}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--browser-output", type=Path, required=True)
    ap.add_argument("--fixtures", type=Path, required=True)
    ap.add_argument("--schemas", type=Path, required=True)
    args = ap.parse_args()
    print(json.dumps(validate(args.browser_output, args.fixtures, args.schemas), indent=2))
