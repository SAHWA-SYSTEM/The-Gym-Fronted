// SAHWA Lector: une el lector de huella USB de recepción (ZKTeco ZK9500, ZK8500R, ZK6500, SLK20R) con la página.
//
// Un navegador no puede ver estos lectores. Este programa vive junto al reloj de Windows, habla con el lector mediante
// la biblioteca de ZKTeco (libzkfp.dll, la instala el programa del lector) y atiende solo a la página de SAHWA en
// http://localhost:5892. La huella NUNCA sale de esta computadora: se guarda cifrada para el usuario de Windows y a la
// página solo se le dice el número de socio reconocido.
//
// Se compila con el csc.exe que trae Windows (C# 5), ver compilar.ps1. No usar sintaxis más nueva.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("SAHWA Lector")]
[assembly: AssemblyProduct("SAHWA Lector")]
[assembly: AssemblyDescription("SAHWA fingerprint reader link")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Zk
{
    const string Dll = "libzkfp.dll";
    [DllImport(Dll)] public static extern int ZKFPM_Init();
    [DllImport(Dll)] public static extern int ZKFPM_Terminate();
    [DllImport(Dll)] public static extern int ZKFPM_GetDeviceCount();
    [DllImport(Dll)] public static extern IntPtr ZKFPM_OpenDevice(int indice);
    [DllImport(Dll)] public static extern int ZKFPM_CloseDevice(IntPtr lector);
    [DllImport(Dll)] public static extern int ZKFPM_GetParameters(IntPtr lector, int codigo, byte[] valor, ref int largo);
    [DllImport(Dll)] public static extern int ZKFPM_AcquireFingerprint(IntPtr lector, byte[] imagen, uint largoImagen, byte[] plantilla, ref int largo);
    [DllImport(Dll)] public static extern IntPtr ZKFPM_DBInit();
    [DllImport(Dll)] public static extern int ZKFPM_DBFree(IntPtr bd);
    [DllImport(Dll)] public static extern int ZKFPM_DBMerge(IntPtr bd, byte[] a, byte[] b, byte[] c, byte[] final, ref int largo);
    [DllImport(Dll)] public static extern int ZKFPM_DBAdd(IntPtr bd, uint numero, byte[] plantilla, uint largo);
    [DllImport(Dll)] public static extern int ZKFPM_DBDel(IntPtr bd, uint numero);
    [DllImport(Dll)] public static extern int ZKFPM_DBIdentify(IntPtr bd, byte[] plantilla, uint largo, ref uint numero, ref uint puntos);
    [DllImport(Dll)] public static extern int ZKFPM_DBMatch(IntPtr bd, byte[] a, uint largoA, byte[] b, uint largoB);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibrary(string nombre);
    public static bool Disponible() { return LoadLibrary(Dll) != IntPtr.Zero; }
    public const int SIN_DEDO = -8;
}

sealed class Registro
{
    public string id = "";
    public string fase = "esperando"; // esperando | listo | duplicada | fallo | vencido
    public int tomas;
    public string aviso = "";         // levantar | distinto
}

/// <summary>Huellas de esta computadora: id del socio → plantilla, cifradas con la cuenta de Windows (DPAPI).</summary>
sealed class Almacen
{
    readonly string archivo;
    readonly Dictionary<string, string> datos = new Dictionary<string, string>();
    public Almacen(string carpeta)
    {
        Directory.CreateDirectory(carpeta);
        archivo = Path.Combine(carpeta, "huellas.dat");
        if (!File.Exists(archivo)) return;
        try
        {
            byte[] claro = ProtectedData.Unprotect(File.ReadAllBytes(archivo), null, DataProtectionScope.CurrentUser);
            datos = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Deserialize<Dictionary<string, string>>(Encoding.UTF8.GetString(claro));
        }
        catch (Exception)
        {
            // Ilegible (otra cuenta de Windows o archivo dañado): se aparta, no se borra.
            File.Move(archivo, archivo + "." + DateTime.Now.ToString("yyyyMMddHHmmss") + ".ilegible");
        }
    }
    public int Total { get { return datos.Count; } }
    public bool Tiene(string id) { return datos.ContainsKey(id); }
    public IEnumerable<KeyValuePair<string, string>> Todas() { return new List<KeyValuePair<string, string>>(datos); }
    public void Poner(string id, byte[] plantilla) { datos[id] = Convert.ToBase64String(plantilla); Guardar(); }
    public void Quitar(string id) { if (datos.Remove(id)) Guardar(); }
    void Guardar()
    {
        byte[] claro = Encoding.UTF8.GetBytes(new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.Serialize(datos));
        string nuevo = archivo + ".nuevo";
        File.WriteAllBytes(nuevo, ProtectedData.Protect(claro, null, DataProtectionScope.CurrentUser));
        if (File.Exists(archivo)) File.Replace(nuevo, archivo, null); else File.Move(nuevo, archivo);
    }
}

sealed class Lector
{
    const int TOMAS = 3;
    readonly object candado = new object();
    readonly Almacen almacen;
    readonly Dictionary<uint, string> numeros = new Dictionary<uint, string>();
    uint siguiente = 1;
    IntPtr bd = IntPtr.Zero;
    bool sdk, conectado;
    Registro registro;
    DateTime registroVence;
    readonly List<byte[]> tomas = new List<byte[]>();
    int lecturas;
    string ultimaId = "";
    bool ultimaReconocida;
    DateTime ultimaEn = DateTime.MinValue;
    volatile bool salir;

    public Lector(Almacen a) { almacen = a; }
    public void Iniciar() { new Thread(Ciclo) { IsBackground = true, Name = "lector" }.Start(); }
    public void Parar() { salir = true; }
    public bool Conectado { get { lock (candado) return conectado; } }
    public bool Sdk { get { lock (candado) return sdk; } }
    public int Total { get { lock (candado) return almacen.Total; } }

    public object Estado()
    {
        lock (candado)
        {
            VencerRegistro();
            return new
            {
                programa = "sahwa-lector", version = Programa.VERSION, sdk = sdk, lector = conectado, huellas = almacen.Total,
                registro = registro == null ? null : new { registro.id, registro.fase, registro.tomas, registro.aviso, total = TOMAS },
                lectura = new { n = lecturas, id = ultimaReconocida ? ultimaId : "", reconocida = ultimaReconocida }
            };
        }
    }
    public void Registrar(string id)
    {
        lock (candado)
        {
            tomas.Clear();
            registro = new Registro { id = id };
            registroVence = DateTime.UtcNow.AddSeconds(90);
        }
    }
    public void Cancelar() { lock (candado) { registro = null; tomas.Clear(); } }
    public bool Tiene(string id) { lock (candado) return almacen.Tiene(id); }
    public void Borrar(string id)
    {
        lock (candado) { QuitarDeBd(id); almacen.Quitar(id); if (registro != null && registro.id == id) registro = null; }
    }

    void VencerRegistro()
    {
        if (registro == null || DateTime.UtcNow <= registroVence) return;
        // El resultado queda unos segundos para que la página lo lea; si se cerró, el lector vuelve a servir para entradas.
        if (registro.fase == "esperando") Terminar("vencido"); else registro = null;
    }
    void Terminar(string fase)
    {
        registro.fase = fase;
        tomas.Clear();
        registroVence = DateTime.UtcNow.AddSeconds(10);
    }
    void QuitarDeBd(string id)
    {
        foreach (KeyValuePair<uint, string> n in new List<KeyValuePair<uint, string>>(numeros))
            if (n.Value == id) { if (bd != IntPtr.Zero) Zk.ZKFPM_DBDel(bd, n.Key); numeros.Remove(n.Key); }
    }
    bool AgregarABd(string id, byte[] plantilla)
    {
        uint n = siguiente++;
        if (Zk.ZKFPM_DBAdd(bd, n, plantilla, (uint)plantilla.Length) != 0) return false;
        numeros[n] = id;
        return true;
    }

    void Ciclo()
    {
        while (!salir)
        {
            try
            {
                if (Zk.Disponible()) { lock (candado) sdk = true; Sesion(); }
            }
            catch (Exception e) { Programa.Anotar(e.ToString()); }
            lock (candado) conectado = false;
            Thread.Sleep(2500); // sin programa, sin lector o desconectado: se vuelve a buscar solo
        }
    }

    /// <summary>De conectar el lector a que se desconecta.</summary>
    void Sesion()
    {
        if (Zk.ZKFPM_Init() != 0) { Zk.ZKFPM_Terminate(); return; }
        IntPtr lector = IntPtr.Zero;
        try
        {
            if (Zk.ZKFPM_GetDeviceCount() <= 0) return;
            lector = Zk.ZKFPM_OpenDevice(0);
            if (lector == IntPtr.Zero) return;
            int ancho = Parametro(lector, 1), alto = Parametro(lector, 2);
            if (ancho <= 0 || alto <= 0 || ancho > 4096 || alto > 4096) { Programa.Anotar("Medidas de imagen no válidas: " + ancho + "x" + alto); return; }
            lock (candado)
            {
                bd = Zk.ZKFPM_DBInit();
                if (bd == IntPtr.Zero) { Programa.Anotar("ZKFPM_DBInit falló"); return; }
                numeros.Clear();
                foreach (KeyValuePair<string, string> h in almacen.Todas()) AgregarABd(h.Key, Convert.FromBase64String(h.Value));
                conectado = true;
            }
            byte[] imagen = new byte[ancho * alto], plantilla = new byte[2048];
            int vacias = 99, fallos = 0;
            DateTime revision = DateTime.UtcNow;
            while (!salir)
            {
                int largo = plantilla.Length;
                int r = Zk.ZKFPM_AcquireFingerprint(lector, imagen, (uint)imagen.Length, plantilla, ref largo);
                if (r == 0 && largo > 0)
                {
                    fallos = 0;
                    // Un mismo apoyo del dedo cuenta una sola vez: hay que levantarlo para la siguiente lectura.
                    if (vacias >= 3) { byte[] t = new byte[largo]; Array.Copy(plantilla, t, largo); Leida(t); }
                    vacias = 0;
                }
                else if (r == Zk.SIN_DEDO) { vacias++; fallos = 0; }
                else if (++fallos >= 25) { Programa.Anotar("El lector dejó de responder (código " + r + ")"); return; }
                if ((DateTime.UtcNow - revision).TotalSeconds > 3)
                {
                    revision = DateTime.UtcNow;
                    if (Zk.ZKFPM_GetDeviceCount() <= 0) return;
                }
                Thread.Sleep(100);
            }
        }
        finally
        {
            lock (candado)
            {
                conectado = false;
                if (bd != IntPtr.Zero) Zk.ZKFPM_DBFree(bd);
                bd = IntPtr.Zero;
                numeros.Clear();
            }
            if (lector != IntPtr.Zero) Zk.ZKFPM_CloseDevice(lector);
            Zk.ZKFPM_Terminate();
        }
    }
    static int Parametro(IntPtr lector, int codigo)
    {
        byte[] v = new byte[4];
        int largo = 4;
        return Zk.ZKFPM_GetParameters(lector, codigo, v, ref largo) == 0 ? BitConverter.ToInt32(v, 0) : 0;
    }

    string Identificar(byte[] t)
    {
        uint n = 0, puntos = 0;
        string id;
        return Zk.ZKFPM_DBIdentify(bd, t, (uint)t.Length, ref n, ref puntos) == 0 && numeros.TryGetValue(n, out id) ? id : null;
    }

    void Leida(byte[] t)
    {
        lock (candado)
        {
            VencerRegistro();
            string id = Identificar(t);
            if (registro != null && registro.fase == "esperando") { Toma(t, id); return; }
            // Tras registrar, los apoyos siguientes no cuentan como entrada hasta que la página cierre el registro.
            if (registro != null) return;
            bool repetida = id != null && ultimaReconocida && id == ultimaId && (DateTime.UtcNow - ultimaEn).TotalSeconds < 4;
            ultimaEn = DateTime.UtcNow;
            if (repetida) return;
            ultimaId = id ?? "";
            ultimaReconocida = id != null;
            lecturas++;
        }
    }

    void Toma(byte[] t, string id)
    {
        if (id != null && id != registro.id) { Terminar("duplicada"); return; }
        if (tomas.Count > 0)
        {
            byte[] previa = tomas[tomas.Count - 1];
            if (Zk.ZKFPM_DBMatch(bd, previa, (uint)previa.Length, t, (uint)t.Length) <= 0) { registro.aviso = "distinto"; return; }
        }
        tomas.Add(t);
        registro.tomas = tomas.Count;
        registro.aviso = "levantar";
        if (tomas.Count < TOMAS) return;
        byte[] final = new byte[2048];
        int largo = final.Length;
        bool bien = Zk.ZKFPM_DBMerge(bd, tomas[0], tomas[1], tomas[2], final, ref largo) == 0 && largo > 0 && largo <= final.Length;
        if (!bien) { Terminar("fallo"); return; }
        Array.Resize(ref final, largo);
        QuitarDeBd(registro.id);
        if (!AgregarABd(registro.id, final)) { Terminar("fallo"); return; }
        try { almacen.Poner(registro.id, final); }
        catch (Exception e) { Programa.Anotar(e.ToString()); QuitarDeBd(registro.id); Terminar("fallo"); return; }
        registro.aviso = "";
        Terminar("listo");
    }
}

/// <summary>Servicio local. Solo responde a la página de SAHWA abierta en esta misma computadora.</summary>
sealed class Servicio
{
    static readonly HashSet<string> Paginas = new HashSet<string>
    {
        "https://sahwa-gym.sahwa-system.workers.dev", "http://localhost:5174", "http://127.0.0.1:5174"
    };
    static readonly Regex IdValido = new Regex(@"^[A-Za-z0-9._:\-]{1,128}$");
    readonly HttpListener http = new HttpListener();
    readonly Lector lector;
    public Servicio(Lector l, int puerto) { lector = l; http.Prefixes.Add("http://localhost:" + puerto + "/"); }
    public void Iniciar()
    {
        http.Start();
        new Thread(delegate ()
        {
            while (http.IsListening)
            {
                HttpListenerContext c;
                try { c = http.GetContext(); } catch (Exception) { return; }
                ThreadPool.QueueUserWorkItem(delegate { try { Atender(c); } catch (Exception e) { Programa.Anotar(e.ToString()); try { c.Response.Abort(); } catch (Exception) { } } });
            }
        }) { IsBackground = true, Name = "servicio" }.Start();
    }

    void Atender(HttpListenerContext c)
    {
        string origen = c.Request.Headers["Origin"] ?? "";
        HttpListenerResponse r = c.Response;
        r.Headers["Cache-Control"] = "no-store";
        r.Headers["Vary"] = "Origin";
        if (!Paginas.Contains(origen)) { Responder(r, 403, new { mensaje = "Origen no permitido" }); return; }
        r.Headers["Access-Control-Allow-Origin"] = origen;
        if (c.Request.HttpMethod == "OPTIONS")
        {
            r.Headers["Access-Control-Allow-Methods"] = "GET, POST";
            r.Headers["Access-Control-Allow-Headers"] = "Content-Type";
            r.Headers["Access-Control-Allow-Private-Network"] = "true";
            r.Headers["Access-Control-Max-Age"] = "600";
            r.StatusCode = 204;
            r.Close();
            return;
        }
        string ruta = c.Request.HttpMethod + " " + c.Request.Url.AbsolutePath;
        if (ruta == "GET /estado") { Responder(r, 200, lector.Estado()); return; }
        if (ruta == "POST /cancelar") { lector.Cancelar(); Responder(r, 200, lector.Estado()); return; }
        if (ruta != "POST /registrar" && ruta != "POST /borrar" && ruta != "POST /tiene") { Responder(r, 404, new { mensaje = "No existe" }); return; }

        string id = LeerId(c.Request);
        if (id == null) { Responder(r, 422, new { mensaje = "Identificador no válido" }); return; }
        if (ruta == "POST /tiene") { Responder(r, 200, new { tiene = lector.Tiene(id) }); return; }
        if (ruta == "POST /borrar") { lector.Borrar(id); Responder(r, 200, lector.Estado()); return; }
        if (!lector.Conectado) { Responder(r, 409, new { mensaje = "No hay lector conectado" }); return; }
        lector.Registrar(id);
        Responder(r, 200, lector.Estado());
    }
    static string LeerId(HttpListenerRequest p)
    {
        if (p.ContentLength64 <= 0 || p.ContentLength64 > 1024) return null;
        try
        {
            string texto;
            using (StreamReader s = new StreamReader(p.InputStream, Encoding.UTF8)) texto = s.ReadToEnd();
            object v;
            return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(texto).TryGetValue("id", out v) && v is string && IdValido.IsMatch((string)v) ? (string)v : null;
        }
        catch (Exception) { return null; }
    }
    static void Responder(HttpListenerResponse r, int codigo, object cuerpo)
    {
        byte[] b = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(cuerpo));
        r.StatusCode = codigo;
        r.ContentType = "application/json; charset=utf-8";
        r.ContentLength64 = b.Length;
        r.OutputStream.Write(b, 0, b.Length);
        r.Close();
    }
}

/// <summary>Textos en el idioma de Windows: español, inglés, portugués o francés.</summary>
static class Texto
{
    static readonly int Idioma = Math.Max(0, Array.IndexOf(new[] { "es", "en", "pt", "fr" }, System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName));
    static readonly bool Conocido = Array.IndexOf(new[] { "es", "en", "pt", "fr" }, System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName) >= 0;
    public static string De(string es, string en, string pt, string fr) { return new[] { es, en, pt, fr }[Conocido ? Idioma : 1]; }
}

static class Programa
{
    public const string VERSION = "1.0";
    const int PUERTO = 5892;
    const string NOMBRE = "SAHWA Lector";
    const string CLAVE_INICIO = @"Software\Microsoft\Windows\CurrentVersion\Run";
    static string carpeta;
    static readonly object candadoNota = new object();

    public static void Anotar(string texto)
    {
        try
        {
            lock (candadoNota)
            {
                string f = Path.Combine(carpeta, "registro.txt");
                if (File.Exists(f) && new FileInfo(f).Length > 200000) File.Delete(f);
                File.AppendAllText(f, DateTime.Now.ToString("s") + " " + texto + Environment.NewLine);
            }
        }
        catch (Exception) { }
    }
    static string Opcion(string[] a, string nombre)
    {
        int i = Array.IndexOf(a, nombre);
        return i >= 0 && i + 1 < a.Length ? a[i + 1] : null;
    }

    [STAThread]
    static void Main(string[] args)
    {
        string datos = Opcion(args, "--datos"); // solo para pruebas
        carpeta = datos ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), NOMBRE);
        Directory.CreateDirectory(carpeta);
        string principal = Opcion(args, "--principal") ?? Application.ExecutablePath;

        // La biblioteca del lector está solo en 32 bits: se abre la versión de 32 bits que va dentro de este programa.
        if (IntPtr.Size == 8 && !Zk.Disponible() && File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.SystemX86), "libzkfp.dll")))
        {
            using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("x86.exe"))
                if (s != null)
                {
                    string exe = Path.Combine(carpeta, "SAHWA-Lector-32.exe");
                    try { using (FileStream f = File.Create(exe)) s.CopyTo(f); } catch (IOException) { /* ya está abierta */ }
                    Process.Start(new ProcessStartInfo(exe, "--principal \"" + principal + "\"" + (datos == null ? "" : " --datos \"" + datos + "\"")) { UseShellExecute = false });
                    return;
                }
        }

        bool primera;
        using (Mutex unico = new Mutex(true, @"Local\SahwaLector", out primera))
        {
            if (!primera)
            {
                MessageBox.Show(Texto.De("SAHWA Lector ya está abierto. Búscalo junto al reloj de Windows.", "SAHWA Lector is already open. Look for it next to the Windows clock.", "O SAHWA Lector já está aberto. Procure ao lado do relógio do Windows.", "SAHWA Lector est déjà ouvert. Cherchez-le près de l’horloge de Windows."), NOMBRE, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            Application.EnableVisualStyles();
            Lector lector = new Lector(new Almacen(carpeta));
            try { new Servicio(lector, PUERTO).Iniciar(); }
            catch (HttpListenerException e)
            {
                Anotar(e.ToString());
                MessageBox.Show(Texto.De("No se pudo abrir el servicio del lector: otro programa usa el puerto ", "The reader service could not start: another program uses port ", "Não foi possível abrir o serviço do leitor: outro programa usa a porta ", "Impossible d’ouvrir le service du lecteur : un autre programme utilise le port ") + PUERTO + ".", NOMBRE, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            lector.Iniciar();
            if (datos == null) OfrecerInicio(principal);
            Application.Run(new Bandeja(lector, principal));
            lector.Parar();
            Thread.Sleep(300);
        }
    }

    static void OfrecerInicio(string exe)
    {
        string marca = Path.Combine(carpeta, "inicio.txt");
        if (File.Exists(marca)) return;
        File.WriteAllText(marca, "preguntado");
        if (MessageBox.Show(Texto.De("¿Abrir SAHWA Lector cada vez que se encienda esta computadora?\n\nAsí el lector de huella siempre estará listo.", "Open SAHWA Lector every time this computer starts?\n\nThe fingerprint reader will always be ready.", "Abrir o SAHWA Lector sempre que este computador ligar?\n\nAssim o leitor de digital estará sempre pronto.", "Ouvrir SAHWA Lector à chaque démarrage de cet ordinateur ?\n\nLe lecteur d’empreintes sera toujours prêt."), NOMBRE, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes)
            PonerInicio(exe, true);
    }
    public static bool EnInicio()
    {
        using (RegistryKey k = Registry.CurrentUser.OpenSubKey(CLAVE_INICIO)) return k != null && k.GetValue(NOMBRE) != null;
    }
    public static void PonerInicio(string exe, bool si)
    {
        try
        {
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(CLAVE_INICIO))
            {
                if (!si) { k.DeleteValue(NOMBRE, false); return; }
                // Se guarda una copia: el archivo descargado suele moverse o borrarse.
                string copia = Path.Combine(carpeta, "SAHWA-Lector.exe");
                if (!string.Equals(exe, copia, StringComparison.OrdinalIgnoreCase)) File.Copy(exe, copia, true);
                k.SetValue(NOMBRE, "\"" + copia + "\"");
            }
        }
        catch (Exception e) { Anotar(e.ToString()); MessageBox.Show(Texto.De("No se pudo cambiar el inicio automático.", "Automatic start could not be changed.", "Não foi possível mudar o início automático.", "Impossible de modifier le démarrage automatique."), NOMBRE); }
    }
}

sealed class Bandeja : ApplicationContext
{
    readonly NotifyIcon icono = new NotifyIcon();
    readonly Lector lector;
    readonly ToolStripMenuItem estado = new ToolStripMenuItem { Enabled = false };
    readonly Icon listo = Dibujar(Color.FromArgb(52, 199, 123)), espera = Dibujar(Color.FromArgb(150, 150, 158));
    string anterior = "";

    public Bandeja(Lector l, string exe)
    {
        lector = l;
        ToolStripMenuItem inicio = new ToolStripMenuItem(Texto.De("Abrir al encender la computadora", "Open when the computer starts", "Abrir ao ligar o computador", "Ouvrir au démarrage de l’ordinateur")) { CheckOnClick = true, Checked = Programa.EnInicio() };
        inicio.Click += delegate { Programa.PonerInicio(exe, inicio.Checked); inicio.Checked = Programa.EnInicio(); };
        ToolStripMenuItem salir = new ToolStripMenuItem(Texto.De("Salir", "Quit", "Sair", "Quitter"));
        salir.Click += delegate { icono.Visible = false; ExitThread(); };
        icono.ContextMenuStrip = new ContextMenuStrip();
        icono.ContextMenuStrip.Items.AddRange(new ToolStripItem[] { estado, new ToolStripSeparator(), inicio, salir });
        icono.Visible = true;
        System.Windows.Forms.Timer reloj = new System.Windows.Forms.Timer { Interval = 1500 };
        reloj.Tick += delegate { Refrescar(); };
        reloj.Start();
        Refrescar();
    }
    void Refrescar()
    {
        string t = !lector.Sdk ? Texto.De("Falta el programa del lector (ZKTeco)", "Reader driver missing (ZKTeco)", "Falta o driver do leitor (ZKTeco)", "Pilote du lecteur manquant (ZKTeco)") : lector.Conectado ? Texto.De("Lector listo", "Reader ready", "Leitor pronto", "Lecteur prêt") : Texto.De("Conecta el lector al USB", "Plug in the USB reader", "Conecte o leitor USB", "Branchez le lecteur USB");
        estado.Text = t + " · " + lector.Total + Texto.De(" huellas", " fingerprints", " digitais", " empreintes");
        if (t == anterior) return;
        icono.Icon = lector.Conectado ? listo : espera;
        icono.Text = ("SAHWA Lector: " + t).Substring(0, Math.Min(63, ("SAHWA Lector: " + t).Length));
        icono.ShowBalloonTip(3000, "SAHWA Lector", t, ToolTipIcon.None);
        anterior = t;
    }
    static Icon Dibujar(Color c)
    {
        using (Bitmap b = new Bitmap(32, 32))
        using (Graphics g = Graphics.FromImage(b))
        using (Brush fondo = new SolidBrush(c))
        using (Pen p = new Pen(Color.White, 2.6f))
        {
            g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            g.FillEllipse(fondo, 1, 1, 30, 30);
            g.DrawArc(p, 8, 7, 16, 18, 180, 180);
            g.DrawArc(p, 12, 11, 8, 12, 180, 180);
            g.DrawLine(p, 8, 16, 8, 21); g.DrawLine(p, 24, 16, 24, 21);
            g.DrawLine(p, 12, 17, 12, 24); g.DrawLine(p, 20, 17, 20, 24);
            return Icon.FromHandle(b.GetHicon());
        }
    }
}
