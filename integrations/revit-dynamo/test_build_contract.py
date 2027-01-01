"""Static tests only: no .NET, native CAD, network, or package restore."""
import pathlib
import unittest
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent
REPO = ROOT.parents[1]


class BuildContract(unittest.TestCase):
    def test_explicit_year_runtime_mapping_and_isolation(self):
        props = ET.parse(ROOT / "Directory.Build.props").getroot()
        groups = {g.attrib.get("Condition"): g for g in props.findall("PropertyGroup")}
        for year, target in [(2025, "net8.0-windows"), (2026, "net8.0-windows"), (2027, "net10.0-windows")]:
            group = groups[f"'$(RevitYear)' == '{year}'"]
            self.assertEqual(group.findtext("AecBuildLane"), str(year))
            self.assertEqual(group.findtext("AecTargetFramework"), target)
            self.assertIn(f"REVIT{year}", group.findtext("DefineConstants"))
        self.assertEqual(props.findtext(".//TargetFramework"), "$(AecTargetFramework)")
        for field in ("BaseOutputPath", "BaseIntermediateOutputPath", "NuGetLockFilePath"):
            self.assertIn("$(AecBuildLane)", props.findtext(f".//{field}"))
        self.assertEqual(props.findtext(".//RestoreLockedMode"), "true")
        self.assertIn("obj/**", props.findtext(".//DefaultItemExcludes"))
        self.assertRegex(props.findtext(".//Version"), r"^20[0-9]{2}\.(?:[1-9]|1[0-2])\.[0-9]+$")

    def test_projects_and_references(self):
        dynamo = ET.parse(ROOT / "DynamoProbe/DynamoProbe.csproj").getroot()
        self.assertEqual(dynamo.findall(".//Reference"), [])
        self.assertEqual(dynamo.findall(".//PackageReference"), [])
        self.assertEqual(len(list((ROOT / "DynamoProbe").glob("*.csproj"))), 1)
        revit = ET.parse(ROOT / "RevitProbe/RevitProbe.csproj").getroot()
        refs = {r.attrib["Include"]:r for r in revit.findall(".//Reference")}
        self.assertEqual(set(refs), {"RevitAPI", "RevitAPIUI"})
        for name, ref in refs.items():
            self.assertEqual(ref.findtext("Private"), "false")
            self.assertEqual(ref.findtext("HintPath"), f"$(RevitApiDir)/{name}.dll")
        self.assertEqual(revit.findall(".//PackageReference"), [])
        tests = ET.parse(ROOT / "Tests/Tests.csproj").getroot()
        pins = {p.attrib["Include"]:p.attrib["Version"] for p in tests.findall(".//PackageReference")}
        self.assertEqual(pins, {"Microsoft.NET.Test.Sdk":"18.0.1", "xunit.v3":"3.2.2",
                                "xunit.runner.visualstudio":"3.1.5"})
        self.assertEqual(tests.find(".//ProjectReference").attrib["Include"], "../DynamoProbe/DynamoProbe.csproj")

    def test_fail_closed_build_gates(self):
        targets = ET.parse(ROOT / "Directory.Build.targets").getroot()
        checks = [e.attrib["Condition"] for e in targets.findall(".//Error")]
        self.assertIn("'$(AecTargetFramework)' == '' Or '$(TargetFramework)' != '$(AecTargetFramework)'", checks)
        self.assertIn("'$(RevitYear)' != '$(AecBuildLane)' Or ('$(RevitYear)' != '2025' And '$(RevitYear)' != '2026' And '$(RevitYear)' != '2027')", checks)
        self.assertIn("(('$(RevitYear)' == '2025' Or '$(RevitYear)' == '2026') And '$(TargetFramework)' != 'net8.0-windows') Or ('$(RevitYear)' == '2027' And '$(TargetFramework)' != 'net10.0-windows')", checks)
        project = ET.parse(ROOT / "RevitProbe/RevitProbe.csproj").getroot()
        checks = [e.attrib["Condition"] for e in project.findall(".//Error")]
        self.assertIn("'$(RevitApiDir)' == '' Or !Exists('$(RevitApiDir)/RevitAPI.dll') Or !Exists('$(RevitApiDir)/RevitAPIUI.dll')", checks)

    def test_workflow_is_dormant_and_has_only_reviewed_local_actions(self):
        workflow = (REPO / ".github/workflows/aec-revit-build-contract.yml").read_text()
        self.assertIn("  workflow_dispatch:", workflow)
        self.assertIn("if: ${{ false }}", workflow)
        self.assertIn("contents: read", workflow)
        self.assertIn("persist-credentials: false", workflow)
        self.assertNotRegex(workflow, r"(?m)^\s*(push|pull_request|schedule):")
        self.assertNotRegex(workflow, r"upload-artifact|id-token: write|contents: write|secrets\.")
        self.assertEqual(len(list(ROOT.rglob("*.dll"))), 0)
        self.assertEqual(len(list(ROOT.rglob("*.addin"))), 0)

    def test_native_probe_is_read_only_and_not_a_model_reader(self):
        native = (ROOT / "RevitProbe/BuildCommand.cs").read_text()
        self.assertIn("TransactionMode.ReadOnly", native)
        self.assertIn("Result.Succeeded", native)
        for forbidden in ("ActiveUIDocument", "Document.", "new Transaction(", "File.", "HttpClient", "Process.Start"):
            self.assertNotIn(forbidden, native)


if __name__ == "__main__":
    unittest.main()
