using ArchiStudio.Dynamo;
using Xunit;

public sealed class BuildProbeTests
{
    [Fact]
    public void SelectedYearMatchesBuildLane()
    {
#if REVIT2025
        Assert.Equal(2025, BuildProbe.RevitYear());
#elif REVIT2026
        Assert.Equal(2026, BuildProbe.RevitYear());
#elif REVIT2027
        Assert.Equal(2027, BuildProbe.RevitYear());
#else
#error A supported Revit year must be selected.
#endif
    }

    [Theory]
    [InlineData(0.0, 0.0)]
    [InlineData(1.0, 1000.0)]
    [InlineData(2.5, 2500.0)]
    public void SyntheticConversion(double metres, double millimetres)
        => Assert.Equal(millimetres, BuildProbe.MetresToMillimetres(metres));

    [Fact]
    public void RejectsNonFiniteNegativeAndOverflow()
    {
        foreach (double length in new[] { -1.0, double.NaN, double.PositiveInfinity, double.MaxValue })
            Assert.Throws<ArgumentOutOfRangeException>(() => BuildProbe.MetresToMillimetres(length));
    }
}
