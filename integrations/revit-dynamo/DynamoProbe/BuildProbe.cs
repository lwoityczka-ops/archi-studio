namespace ArchiStudio.Dynamo;

/// <summary>Pure version probe. Does not read Dynamo graphs or native models.</summary>
public static class BuildProbe
{
    public static int RevitYear()
    {
#if REVIT2025
        return 2025;
#elif REVIT2026
        return 2026;
#elif REVIT2027
        return 2027;
#else
#error A supported Revit year must be selected.
#endif
    }

    /// <summary>Pure synthetic unit conversion, not a measurement of a model.</summary>
    public static double MetresToMillimetres(double length)
    {
        if (!double.IsFinite(length) || length < 0 || length > double.MaxValue / 1000)
            throw new ArgumentOutOfRangeException(nameof(length));
        return length * 1000;
    }
}
