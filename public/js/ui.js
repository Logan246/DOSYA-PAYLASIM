const UI = {
    viewType: 'grid',

    temizIsim(name) {
        if (!name) return "";
        return name.includes('_') && !isNaN(name.split('_')[0]) ? name.split('_').slice(1).join('_') : name;
    },

    render(items, containerId) {
        const container = document.getElementById(containerId);
        if (this.viewType === 'grid') {
            container.innerHTML = `<div class="grid-view">${items.map((i, idx) => `
                <div class="file-card" data-idx="${idx}">
                    <input type="checkbox" class="file-check" data-path="${i.path}">
                    <i class="fas ${i.isDir ? 'fa-folder' : 'fa-file-alt'}" style="color:${i.isDir ? '#fbbf24' : '#94a3b8'}"></i>
                    <div class="name">${this.temizIsim(i.displayName)}</div>
                </div>
            `).join('')}</div>`;
        } else {
            container.innerHTML = `<div class="list-view"><table style="width:100%; border-collapse:collapse;">
                <thead style="background:#f1f5f9; font-size:12px; text-align:left;">
                    <tr><th style="padding:10px;"></th><th>İsim</th><th>Boyut</th></tr>
                </thead>
                <tbody>${items.map((i, idx) => `
                    <tr style="border-bottom:1px solid #eee;" data-idx="${idx}">
                        <td style="padding:10px;"><input type="checkbox" class="file-check" data-path="${i.path}"></td>
                        <td class="file-clickable" style="cursor:pointer; padding:10px;">
                            <i class="fas ${i.isDir ? 'fa-folder' : 'fa-file-alt'}" style="color:${i.isDir ? '#fbbf24' : '#94a3b8'}; margin-right:10px;"></i>
                            ${this.temizIsim(i.displayName)}
                        </td>
                        <td>${i.isDir ? '--' : i.size + ' KB'}</td>
                    </tr>
                `).join('')}</tbody></table></div>`;
        }
    },

    renderBreadcrumb(path) {
        const cleanPath = path.replace(/^uploads\\?|^uploads\/?/, "");
        const parts = cleanPath.split(/[\\/]/).filter(p => p);
        let html = `<b data-path="">Root</b>`;
        let temp = "";
        parts.forEach(p => {
            temp += (temp ? "\\" : "") + p;
            html += ` <i class="fas fa-chevron-right" style="font-size:10px; margin:0 8px; color:#cbd5e1"></i> 
                      <b data-path="${temp.replace(/\\/g, '\\\\')}">${p}</b>`;
        });
        document.getElementById('pathLinks').innerHTML = html;
    }
};