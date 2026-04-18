const Api = {
    async browse(path) {
        const r = await fetch(`/api/browse?path=${encodeURIComponent(path)}`);
        return await r.json();
    },
    async getAllData() {
        const r = await fetch('/api/all-data');
        return await r.json();
    },
    async upload(path, files) {
        const fd = new FormData();
        fd.append('path', path);
        for (let f of files) fd.append('files', f);
        return await fetch('/upload', { method: 'POST', body: fd });
    },
    async deleteItems(paths) {
        return await fetch('/api/bulk-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paths })
        });
    },
    async moveItems(paths, targetPath) {
        return await fetch('/api/bulk-move', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ paths, targetPath })
        });
    },
    async createFolder(name, currentPath) {
        return await fetch('/api/mkdir', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderName: name, currentPath: currentPath })
        });
    }
};