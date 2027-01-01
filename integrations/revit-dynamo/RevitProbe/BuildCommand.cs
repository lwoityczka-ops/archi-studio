using Autodesk.Revit.Attributes;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;

namespace ArchiStudio.Revit;

/// <summary>Compilation/registration probe only; no model access or side effects.</summary>
[Transaction(TransactionMode.ReadOnly)]
public sealed class BuildCommand : IExternalCommand
{
    public Result Execute(ExternalCommandData commandData, ref string message, ElementSet elements)
        => Result.Succeeded;
}
