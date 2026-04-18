const express = require('express');
const multer = require('multer');
const session = require('express-session');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');

const app = express();
const PORT = 3000;

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const PUBLIC_DIR = path.join(__dirname, 'public');

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: 'zeybek-drive-ultimate-2026',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

const auth = (req, res, next) => {
    if (req.session.user) next();
    else res.status(401).json({ error: "Giriş gerekli" });
};

const getCleanName = (name) => {
    if (!name) return "";
    if (name.includes('_') && !isNaN(name.split('_')[0])) {
        return name.split('_').slice(1).join('_');
    }
    return name;
};

const getSafePath = (reqPath = "") => {
    const targetPath = path.resolve(UPLOADS_DIR, reqPath);
    if (!targetPath.startsWith(UPLOADS_DIR)) return UPLOADS_DIR;
    return targetPath;
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const targetDir = getSafePath(req.body.path || "");
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
        cb(null, targetDir);
    },
    filename: (req, file, cb) => {
        const targetDir = getSafePath(req.body.path || "");
        let originalName = Buffer.from(file.originalname, 'latin1').toString('utf8').replace(/\s+/g, '_');
        let finalName = originalName;
        let counter = 1;
        while (fs.existsSync(path.join(targetDir, finalName))) {
            const ext = path.extname(originalName);
            const base = path.basename(originalName, ext);
            finalName = `${base}(${counter})${ext}`;
            counter++;
        }
        cb(null, finalName);
    }
});
const upload = multer({ storage });

// GLOBAL ARAMA İÇİN TÜM DOSYALARI TARAYAN SERVİS
app.get('/api/all-data', auth, (req, res) => {
    let allItems = [];
    const scan = (dir, relPath = "") => {
        const items = fs.readdirSync(dir);
        items.forEach(item => {
            const fullPath = path.join(dir, item);
            const stats = fs.statSync(fullPath);
            const itemRelPath = path.join(relPath, item);
            
            allItems.push({
                name: item,
                displayName: getCleanName(item),
                path: itemRelPath,
                isDir: stats.isDirectory(),
                size: (stats.size / 1024).toFixed(2),
                date: stats.mtime,
                ext: path.extname(item).toLowerCase()
            });
            if (stats.isDirectory()) scan(fullPath, itemRelPath);
        });
    };
    try {
        scan(UPLOADS_DIR);
        res.json({ 
            allItems, 
            recent: [...allItems].sort((a,b) => b.date - a.date).slice(0, 10),
            folders: allItems.filter(i => i.isDir).map(i => i.path)
        });
    } catch (e) { res.status(500).send("Tarama hatası"); }
});

app.get('/api/browse', auth, (req, res) => {
    const subPath = req.query.path || "";
    const targetDir = getSafePath(subPath);
    try {
        const items = fs.readdirSync(targetDir);
        const result = items.map(item => {
            const fullPath = path.join(targetDir, item);
            const stats = fs.statSync(fullPath);
            return {
                name: item,
                displayName: getCleanName(item),
                isDir: stats.isDirectory(),
                size: (stats.size / 1024).toFixed(2),
                date: stats.mtime,
                ext: path.extname(item).toLowerCase(),
                path: path.join(subPath, item)
            };
        });
        res.json({ items: result, currentPath: subPath, user: req.session.user });
    } catch (e) { res.status(500).send("Hata"); }
});

app.get('/download', auth, (req, res) => {
    const targetPath = getSafePath(req.query.path);
    if (!fs.existsSync(targetPath)) return res.status(404).send("Dosya bulunamadı.");
    const stats = fs.statSync(targetPath);
    const fileName = path.basename(targetPath);
    if (stats.isDirectory()) {
        const zip = new AdmZip();
        zip.addLocalFolder(targetPath);
        res.set('Content-Disposition', `attachment; filename=${encodeURIComponent(fileName)}.zip`);
        return res.send(zip.toBuffer());
    } else {
        return res.download(targetPath, getCleanName(fileName));
    }
});

app.post('/api/bulk-delete', auth, (req, res) => {
    req.body.paths.forEach(p => {
        const f = getSafePath(p);
        if (fs.existsSync(f)) fs.statSync(f).isDirectory() ? fs.rmSync(f, {recursive:true}) : fs.unlinkSync(f);
    });
    res.json({ success: true });
});

app.post('/api/mkdir', auth, (req, res) => {
    const target = path.join(getSafePath(req.body.currentPath), req.body.folderName.replace(/\s+/g, "_"));
    if (!fs.existsSync(target)) fs.mkdirSync(target);
    res.json({ success: true });
});

app.post('/upload', auth, upload.array('files', 50), (req, res) => res.json({ success: true }));

app.post('/login', (req, res) => {
    const { user, pass } = req.body;
    if (pass === '1234') {
        req.session.user = { name: user || 'Misafir' };
        res.redirect('/');
    } else { res.send("Hatalı şifre!"); }
});

app.get('/logout', (req, res) => { req.session.destroy(); res.redirect('/login'); });
app.get('/', (req, res) => req.session.user ? res.sendFile(path.join(PUBLIC_DIR, 'index.html')) : res.redirect('/login'));
app.get('/login', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'login.html')));
app.use(express.static('public'));

app.listen(PORT, () => console.log(`🚀 Sunucu http://localhost:${PORT} portunda çalışıyor.`));