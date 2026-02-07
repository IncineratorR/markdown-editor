// Markdown Editor with Live Preview

class MarkdownEditor {
    constructor() {
        this.editor = document.getElementById('editor');
        this.preview = document.getElementById('preview');
        this.files = JSON.parse(localStorage.getItem('md-files')) || {};
        this.currentFile = localStorage.getItem('md-current') || 'Untitled';
        this.autoSaveTimer = null;
        this.init();
    }

    init() {
        // Configure marked
        marked.setOptions({
            breaks: true,
            gfm: true,
            headerIds: false,
        });

        // Load content
        this.loadFile(this.currentFile);
        this.updateFileList();

        // Editor events
        this.editor.addEventListener('input', () => {
            this.renderPreview();
            this.updateStats();
            this.autoSave();
        });

        // Toolbar
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', () => this.insertMarkdown(btn.dataset.action));
        });

        // Keyboard shortcuts
        this.editor.addEventListener('keydown', (e) => this.handleShortcuts(e));

        // Tab support
        this.editor.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = this.editor.selectionStart;
                this.editor.value = this.editor.value.substring(0, start) + '  ' + this.editor.value.substring(this.editor.selectionEnd);
                this.editor.selectionStart = this.editor.selectionEnd = start + 2;
                this.renderPreview();
            }
        });

        // Buttons
        document.getElementById('newBtn').addEventListener('click', () => this.newFile());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveFile());
        document.getElementById('downloadBtn').addEventListener('click', () => this.downloadFile());
        document.getElementById('copyHtmlBtn').addEventListener('click', () => this.copyHTML());
        document.getElementById('fileSelect').addEventListener('change', (e) => {
            if (e.target.value) this.loadFile(e.target.value);
        });

        // Initial render
        this.renderPreview();
        this.updateStats();
    }

    renderPreview() {
        const raw = marked.parse(this.editor.value);
        this.preview.innerHTML = typeof DOMPurify !== 'undefined' ? DOMPurify.sanitize(raw) : raw;
    }

    insertMarkdown(action) {
        const start = this.editor.selectionStart;
        const end = this.editor.selectionEnd;
        const selected = this.editor.value.substring(start, end);
        let insert = '';

        const actions = {
            bold: { before: '**', after: '**', placeholder: 'bold text' },
            italic: { before: '*', after: '*', placeholder: 'italic text' },
            heading: { before: '## ', after: '', placeholder: 'Heading' },
            link: { before: '[', after: '](url)', placeholder: 'link text' },
            image: { before: '![', after: '](url)', placeholder: 'alt text' },
            code: { before: '`', after: '`', placeholder: 'code' },
            codeblock: { before: '```\n', after: '\n```', placeholder: 'code block' },
            list: { before: '- ', after: '', placeholder: 'list item' },
            olist: { before: '1. ', after: '', placeholder: 'list item' },
            quote: { before: '> ', after: '', placeholder: 'quote' },
            hr: { before: '\n---\n', after: '', placeholder: '' },
            table: { before: '| Header 1 | Header 2 | Header 3 |\n|----------|----------|----------|\n| Cell 1   | Cell 2   | Cell 3   |\n', after: '', placeholder: '' },
        };

        const a = actions[action];
        if (!a) return;

        const text = selected || a.placeholder;
        insert = a.before + text + a.after;

        this.editor.value = this.editor.value.substring(0, start) + insert + this.editor.value.substring(end);
        this.editor.focus();
        
        const newCursorPos = start + a.before.length + text.length;
        this.editor.selectionStart = start + a.before.length;
        this.editor.selectionEnd = newCursorPos;

        this.renderPreview();
        this.updateStats();
        this.autoSave();
    }

    handleShortcuts(e) {
        if (e.ctrlKey || e.metaKey) {
            switch (e.key) {
                case 'b': e.preventDefault(); this.insertMarkdown('bold'); break;
                case 'i': e.preventDefault(); this.insertMarkdown('italic'); break;
                case 's': e.preventDefault(); this.saveFile(); break;
                case 'k': e.preventDefault(); this.insertMarkdown('link'); break;
            }
        }
    }

    updateStats() {
        const text = this.editor.value;
        const chars = text.length;
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        const lines = text.split('\n').length;
        const readTime = Math.max(1, Math.ceil(words / 200));

        document.getElementById('charCount').textContent = `${chars} chars`;
        document.getElementById('wordCount').textContent = `${words} words`;
        document.getElementById('lineCount').textContent = `${lines} lines`;
        document.getElementById('readTime').textContent = `${readTime} min read`;
    }

    // File operations
    autoSave() {
        clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = setTimeout(() => {
            this.files[this.currentFile] = this.editor.value;
            localStorage.setItem('md-files', JSON.stringify(this.files));
        }, 500);
    }

    saveFile() {
        this.files[this.currentFile] = this.editor.value;
        localStorage.setItem('md-files', JSON.stringify(this.files));
        this.showToast('💾 Saved!');
    }

    newFile() {
        const name = prompt('File name:');
        if (!name) return;
        this.currentFile = name;
        this.files[name] = '';
        this.editor.value = '';
        localStorage.setItem('md-current', name);
        this.saveFile();
        this.updateFileList();
        this.renderPreview();
        this.updateStats();
    }

    loadFile(name) {
        this.saveFile(); // save current first
        this.currentFile = name;
        this.editor.value = this.files[name] || '';
        localStorage.setItem('md-current', name);
        this.renderPreview();
        this.updateStats();
    }

    updateFileList() {
        const select = document.getElementById('fileSelect');
        select.innerHTML = '<option value="">📂 Files</option>';
        Object.keys(this.files).forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = `📄 ${name}`;
            if (name === this.currentFile) opt.selected = true;
            select.appendChild(opt);
        });
    }

    downloadFile() {
        const blob = new Blob([this.editor.value], { type: 'text/markdown' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.currentFile}.md`;
        a.click();
        URL.revokeObjectURL(url);
        this.showToast('⬇️ Downloaded!');
    }

    copyHTML() {
        const html = this.preview.innerHTML;
        navigator.clipboard.writeText(html).then(() => {
            this.showToast('📋 HTML copied to clipboard!');
        });
    }

    showToast(msg) {
        const toast = document.getElementById('toast');
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 2000);
    }
}

document.addEventListener('DOMContentLoaded', () => new MarkdownEditor());
