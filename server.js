const express = require('express');
const multer = require('multer');
const session = require('express-session');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Yollar
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');
const LOG_FILE = path.join(__dirname, 'sistem.log');

// Klasör Kontrolleri
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(session({
    secret: 'zeybek-enterprise-key',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

// Log Fonksiyonu
const logger = (msg, user = 'Sistem') => {
    const log = `[${new Date().toLocaleString()}] [${user}] ${msg}\n`;
    fs.appendFileSync(LOG_FILE, log);
};

// Multer Yapılandırması
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const kat = req.body.kategori || 'Genel';
        const yol = path.join(UPLOADS_DIR, kat);
        if (!fs.existsSync(yol)) fs.mkdirSync(yol, { recursive: true });
        cb(null, yol);
    },
    filename: (req, file, cb) => {
        const ad = Buffer.from(file.originalname, 'latin1').toString('utf8');
        cb(null, Date.now() + "_" + ad);
    }
});
const upload = multer({ storage: storage });

// Middleware: Giriş Kontrolü
const auth = (req, res, next) => {
    if (req.session.user) next();
    else res.redirect('/login');
};

// --- ROTALAR ---

app.get('/login', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));

app.post('/login', (req, res) => {
    const { user, pass } = req.body;
    if (pass === '1234') { 
        req.session.user = { name: user, role: user === 'emre' ? 'admin' : 'user' };
        logger("Giriş yapıldı", user);
        res.redirect('/');
    } else {
        res.send("Hatalı şifre! <a href='/login'>Tekrar dene</a>");
    }
});

app.get('/logout', (req, res) => {
    logger("Çıkış yapıldı", req.session.user?.name);
    req.session.destroy();
    res.redirect('/login');
});

// API: Dosyaları Tara
app.get('/api/files', auth, (req, res) => {
    let files = [];
    const scan = (dir) => {
        if (!fs.existsSync(dir)) return;
        fs.readdirSync(dir).forEach(item => {
            const fullPath = path.join(dir, item);
            const stats = fs.statSync(fullPath);
            if (stats.isDirectory()) scan(fullPath);
            else {
                files.push({
                    name: item,
                    rawName: item.includes('_') ? item.split('_').slice(1).join('_') : item,
                    cat: path.basename(path.dirname(fullPath)),
                    size: (stats.size / 1024).toFixed(2),
                    date: stats.birthtime,
                    ext: path.extname(item).toLowerCase()
                });
            }
        });
    };
    scan(UPLOADS_DIR);
    res.json({ files, user: req.session.user });
});

// API: Sistem Durumu (Disk Hesaplama)
app.get('/api/status', auth, (req, res) => {
    let totalSize = 0;
    const calculate = (dir) => {
        if (!fs.existsSync(dir)) return;
        fs.readdirSync(dir).forEach(i => {
            const p = path.join(dir, i);
            if (fs.statSync(p).isDirectory()) calculate(p);
            else totalSize += fs.statSync(p).size;
        });
    };
    calculate(UPLOADS_DIR);
    const mb = (totalSize / (1024 * 1024)).toFixed(2);
    res.json({ storage: `${mb} MB / 5000 MB`, percent: (mb / 5000 * 100).toFixed(1) });
});

// Dosya İşlemleri
app.post('/upload', auth, upload.single('file'), (req, res) => {
    logger(`Dosya yüklendi: ${req.file.filename}`, req.session.user.name);
    res.redirect('/');
});

app.get('/delete/:kat/:dosya', auth, (req, res) => {
    if (req.session.user.role !== 'admin') return res.status(403).send("Yetkisiz işlem!");
    const yol = path.join(UPLOADS_DIR, req.params.kat, req.params.dosya);
    if (fs.existsSync(yol)) {
        fs.unlinkSync(yol);
        logger(`Dosya silindi: ${req.params.dosya}`, req.session.user.name);
    }
    res.redirect('/');
});

app.get('/download/:kat/:dosya', auth, (req, res) => {
    res.download(path.join(UPLOADS_DIR, req.params.kat, req.params.dosya));
});

// Dosya Oku (Script Önizleme)
app.get('/read/:kat/:dosya', auth, (req, res) => {
    const yol = path.join(UPLOADS_DIR, req.params.kat, req.params.dosya);
    if (fs.existsSync(yol)) res.send(fs.readFileSync(yol, 'utf8'));
    else res.status(404).send("Dosya bulunamadı.");
});

app.get('/', auth, (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));
app.use(express.static('public'));

app.listen(PORT, () => console.log(`🚀 Enterprise Server: http://localhost:${PORT}`));