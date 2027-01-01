using System.Reflection;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Loader;
using System.Text;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.Text;

// Compiles and runs the learner's C# program inside the browser. Built by tools/engines/build.sh.
public static partial class Host
{
    static readonly List<MetadataReference> Refs = new();
    static MethodInfo? entry;
    static MethodInfo? asyncEntry;

    [JSImport("write", "host")] static partial void Write(int fd, string s);
    // One line without the line break, or null at the end of input.
    [JSImport("readLine", "host")] private static partial string? ReadLine();

    public static void Main() { }

    [JSExport] public static void AddReference(byte[] dll) => Refs.Add(MetadataReference.CreateFromImage(dll));

    // Implicit usings are the ones a console project gets by default.
    const string Usings = "global using System;global using System.IO;global using System.Linq;global using System.Collections.Generic;global using System.Threading;global using System.Threading.Tasks;global using System.Net.Http;";

    [JSExport] public static bool Compile(string[] names, string[] sources)
    {
        var opt = new CSharpParseOptions(LanguageVersion.Latest);
        var trees = names.Select((n, i) => CSharpSyntaxTree.ParseText(SourceText.From(sources[i], Encoding.UTF8), opt, n)).ToList();
        trees.Add(CSharpSyntaxTree.ParseText(Usings, opt, "GlobalUsings.g.cs"));
        var comp = CSharpCompilation.Create("program", trees, Refs, new CSharpCompilationOptions(OutputKind.ConsoleApplication,
            concurrentBuild: false, allowUnsafe: true, nullableContextOptions: NullableContextOptions.Enable));
        using var ms = new MemoryStream();
        var res = comp.Emit(ms);
        foreach (var d in res.Diagnostics.Where(d => d.Severity >= DiagnosticSeverity.Warning).OrderBy(d => d.Location.SourceSpan.Start))
        {
            var p = d.Location.GetLineSpan();
            var at = p.IsValid ? $"{p.Path}({p.StartLinePosition.Line + 1},{p.StartLinePosition.Character + 1}): " : "";
            Write(2, $"{at}{d.Severity.ToString().ToLowerInvariant()} {d.Id}: {d.GetMessage()}\n");
        }
        if (!res.Success) return false;
        ms.Position = 0;
        entry = new AssemblyLoadContext("program").LoadFromStream(ms).EntryPoint!;
        // For "async Task Main" the compiler adds a wrapper that blocks the thread; the browser
        // has only one thread, so the original method is awaited instead.
        asyncEntry = entry.DeclaringType!.GetMethods(BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public)
            .FirstOrDefault(m => m != entry && typeof(Task).IsAssignableFrom(m.ReturnType) && (m.Name == "Main" || m.Name == "<Main>$"));
        return true;
    }

    [JSExport] public static async Task<int> Run()
    {
        Console.SetOut(new Out(1)); Console.SetError(new Out(2)); Console.SetIn(new In());
        var main = entry!.Name == "<Main>" ? asyncEntry ?? entry : entry;
        try
        {
            var r = main.Invoke(null, main.GetParameters().Length == 0 ? null : new object[] { Array.Empty<string>() });
            if (r is Task t) { await t; r = t is Task<int> ti ? ti.Result : 0; }
            return r is int code ? code : Environment.ExitCode;
        }
        catch (Exception e)
        {
            var x = e is TargetInvocationException { InnerException: { } i } ? i : e;
            // Frames of this host are of no use to the learner.
            var text = string.Join("\n", x.ToString().Split('\n').Where(l => !l.Contains("at Host.") && !l.Contains("System.Reflection.")));
            Write(2, "Unhandled exception. " + text.TrimEnd() + "\n");
            return 134;
        }
    }

    sealed class Out(int fd) : TextWriter
    {
        public override Encoding Encoding => Encoding.UTF8;
        public override void Write(char c) => Host.Write(fd, c.ToString());
        public override void Write(string? s) { if (!string.IsNullOrEmpty(s)) Host.Write(fd, s); }
        public override void Write(char[] b, int i, int n) => Host.Write(fd, new string(b, i, n));
        public override void WriteLine() => Host.Write(fd, "\n");
        public override void WriteLine(string? s) => Host.Write(fd, s + "\n");
    }

    sealed class In : TextReader
    {
        string buf = ""; int pos; bool end;
        bool Fill() { if (pos < buf.Length) return true; if (end) return false; var l = Host.ReadLine(); if (l == null) { end = true; return false; } buf = l + "\n"; pos = 0; return true; }
        public override int Peek() => Fill() ? buf[pos] : -1;
        public override int Read() => Fill() ? buf[pos++] : -1;
        public override string? ReadLine() { if (!Fill()) return null; var s = buf[pos..^1]; pos = buf.Length; return s; }
    }
}
