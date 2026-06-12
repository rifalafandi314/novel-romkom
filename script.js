// ============================================
// Novel Reader - Main JavaScript
// ============================================

class NovelReader {
    constructor() {
        // State
        this.currentChapter = 1;
        this.totalChapters = 3; // Default, will be updated
        this.audioPlaying = false;
        this.audioVolume = 30;
        this.theme = 'light';
        
        // DOM Elements
        this.elements = {
            chapterContent: document.getElementById('chapterContent'),
            chapterText: document.getElementById('chapterText'),
            loadingState: document.getElementById('loadingState'),
            errorState: document.getElementById('errorState'),
            chapterList: document.getElementById('chapterList'),
            progressBar: document.getElementById('progressBar'),
            chapterIndicator: document.getElementById('chapterIndicator'),
            audio: document.getElementById('backgroundAudio'),
            audioToggle: document.getElementById('audioToggle'),
            volumeSlider: document.getElementById('volumeSlider'),
            volumeValue: document.getElementById('volumeValue'),
            themeToggle: document.getElementById('themeToggle'),
            sidebar: document.getElementById('sidebar'),
            overlay: document.getElementById('overlay'),
            volumeControl: document.getElementById('volumeControl'),
        };

        // Initialize
        this.init();
    }

    async init() {
        this.loadPreferences();
        this.setupAudio();
        this.setupEventListeners();
        await this.detectTotalChapters();
        this.navigateToChapter(this.currentChapter);
    }

    // ============================================
    // LocalStorage Management
    // ============================================
    
    loadPreferences() {
        // Load theme
        const savedTheme = localStorage.getItem('novel-reader-theme');
        if (savedTheme) {
            this.theme = savedTheme;
        } else {
            // Check system preference
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                this.theme = 'dark';
            }
        }
        this.applyTheme();

        // Load last chapter
        const savedChapter = localStorage.getItem('novel-reader-chapter');
        if (savedChapter) {
            this.currentChapter = parseInt(savedChapter) || 1;
        }

        // Load audio preferences
        const savedVolume = localStorage.getItem('novel-reader-volume');
        if (savedVolume !== null) {
            this.audioVolume = parseInt(savedVolume) || 30;
        }

        const savedAudioState = localStorage.getItem('novel-reader-audio-state');
        if (savedAudioState === 'playing') {
            this.audioPlaying = true;
        }
    }

    savePreferences() {
        localStorage.setItem('novel-reader-theme', this.theme);
        localStorage.setItem('novel-reader-chapter', this.currentChapter);
        localStorage.setItem('novel-reader-volume', this.audioVolume);
        localStorage.setItem('novel-reader-audio-state', this.audioPlaying ? 'playing' : 'paused');
    }

    // ============================================
    // Theme Management
    // ============================================

    applyTheme() {
        document.documentElement.setAttribute('data-theme', this.theme);
    }

    toggleTheme() {
        this.theme = this.theme === 'light' ? 'dark' : 'light';
        this.applyTheme();
        this.savePreferences();
    }

    // ============================================
    // Audio Management
    // ============================================

    setupAudio() {
        const audio = this.elements.audio;
        const volumeSlider = this.elements.volumeSlider;
        
        // Set initial volume
        audio.volume = this.audioVolume / 100;
        volumeSlider.value = this.audioVolume;
        this.updateVolumeDisplay();
        
        // Try to autoplay
        if (this.audioPlaying) {
            this.attemptAutoplay();
        }
        
        // Update audio toggle button state
        this.updateAudioButton();
    }

    async attemptAutoplay() {
        const audio = this.elements.audio;
        try {
            await audio.play();
            this.audioPlaying = true;
        } catch (error) {
            // Autoplay blocked
            console.log('Autoplay blocked, waiting for user interaction');
            this.audioPlaying = false;
        }
        this.updateAudioButton();
        this.savePreferences();
    }

    toggleAudio() {
        const audio = this.elements.audio;
        
        if (this.audioPlaying) {
            audio.pause();
            this.audioPlaying = false;
        } else {
            audio.play()
                .then(() => {
                    this.audioPlaying = true;
                })
                .catch(error => {
                    console.error('Audio playback failed:', error);
                    this.audioPlaying = false;
                });
            this.updateAudioButton();
            this.savePreferences();
        }
        
        this.updateAudioButton();
        this.savePreferences();
    }

    updateAudioButton() {
        const button = this.elements.audioToggle;
        if (this.audioPlaying) {
            button.innerHTML = `
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
                    <line x1="23" y1="9" x2="17" y2="15"/>
                    <line x1="17" y1="9" x2="23" y2="15"/>
                </svg>
            `;
            button.title = 'Pause audio';
        } else {
            button.innerHTML = `
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M9 18V5l12-2v13"/>
                    <circle cx="6" cy="18" r="3"/>
                    <circle cx="18" cy="16" r="3"/>
                </svg>
            `;
            button.title = 'Play audio';
        }
    }

    changeVolume(value) {
        this.audioVolume = parseInt(value);
        this.elements.audio.volume = this.audioVolume / 100;
        this.updateVolumeDisplay();
        this.savePreferences();
    }

    updateVolumeDisplay() {
        this.elements.volumeValue.textContent = `${this.audioVolume}%`;
    }

    // ============================================
    // Chapter Management
    // ============================================

    async detectTotalChapters() {
        // Try to detect how many chapters exist
        let chapterNum = 1;
        const maxAttempts = 50; // Safety limit
        
        for (let i = 1; i <= maxAttempts; i++) {
            const exists = await this.checkChapterExists(i);
            if (!exists) {
                break;
            }
            chapterNum = i;
        }
        
        this.totalChapters = chapterNum;
        this.renderChapterList();
    }

    async checkChapterExists(chapterNum) {
        try {
            const response = await fetch(`data/chapter-${String(chapterNum).padStart(2, '0')}.txt`);
            return response.ok;
        } catch {
            return false;
        }
    }

    async fetchChapter(chapterNum) {
        const url = `data/chapter-${String(chapterNum).padStart(2, '0')}.txt`;
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error('Chapter not found');
            }
            const text = await response.text();
            return text;
        } catch (error) {
            throw new Error('Chapter tidak ditemukan');
        }
    }

    formatChapterContent(rawText) {
        // Split by newlines and format
        const lines = rawText.trim().split('\n');
        let formatted = '';
        let firstLine = true;
        
        for (let line of lines) {
            line = line.trim();
            if (!line) continue;
            
            if (firstLine) {
                // Assume first non-empty line is the title
                formatted += `<h2>${this.escapeHtml(line)}</h2>\n`;
                firstLine = false;
            } else {
                formatted += `<p>${this.escapeHtml(line)}</p>\n`;
            }
        }
        
        return formatted;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    renderChapterList() {
        const list = this.elements.chapterList;
        list.innerHTML = '';
        
        for (let i = 1; i <= this.totalChapters; i++) {
            const item = document.createElement('div');
            item.className = 'chapter-item';
            item.textContent = `Chapter ${i}`;
            item.dataset.chapter = i;
            
            if (i === this.currentChapter) {
                item.classList.add('active');
            }
            
            item.addEventListener('click', () => {
                this.navigateToChapter(i);
                this.closeSidebar();
            });
            
            list.appendChild(item);
        }
    }

    updateChapterListActive() {
        const items = this.elements.chapterList.querySelectorAll('.chapter-item');
        items.forEach(item => {
            if (parseInt(item.dataset.chapter) === this.currentChapter) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    async navigateToChapter(chapterNum) {
        // Validate chapter number
        if (chapterNum < 1 || chapterNum > this.totalChapters) {
            return;
        }
        
        // Update state
        this.currentChapter = chapterNum;
        this.savePreferences();
        
        // Show loading state
        this.showLoading();
        
        // Fetch chapter content
        try {
            const content = await this.fetchChapter(chapterNum);
            const formatted = this.formatChapterContent(content);
            
            // Display content with fade effect
            this.elements.chapterText.innerHTML = formatted;
            this.showContent();
            
            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
            
            // Reset progress bar
            this.elements.progressBar.style.width = '0%';
            
        } catch (error) {
            this.showError();
        }
        
        // Update UI
        this.updateChapterIndicator();
        this.updateChapterListActive();
        this.updateNavButtons();
        this.renderChapterList(); // Refresh list in case total changed
    }

    showLoading() {
        this.elements.loadingState.style.display = 'flex';
        this.elements.errorState.style.display = 'none';
        this.elements.chapterText.style.display = 'none';
    }

    showContent() {
        this.elements.loadingState.style.display = 'none';
        this.elements.errorState.style.display = 'none';
        this.elements.chapterText.style.display = 'block';
        
        // Trigger fade animation
        this.elements.chapterText.style.animation = 'none';
        this.elements.chapterText.offsetHeight; // Trigger reflow
        this.elements.chapterText.style.animation = 'fadeIn 0.4s ease';
    }

    showError() {
        this.elements.loadingState.style.display = 'none';
        this.elements.errorState.style.display = 'flex';
        this.elements.chapterText.style.display = 'none';
    }

    updateChapterIndicator() {
        this.elements.chapterIndicator.textContent = `Chapter ${this.currentChapter}`;
    }

    updateNavButtons() {
        const prevButtons = document.querySelectorAll('#prevChapter, #prevChapterBottom');
        const nextButtons = document.querySelectorAll('#nextChapter, #nextChapterBottom');
        
        prevButtons.forEach(btn => {
            btn.disabled = this.currentChapter <= 1;
        });
        
        nextButtons.forEach(btn => {
            btn.disabled = this.currentChapter >= this.totalChapters;
        });
    }

    nextChapter() {
        if (this.currentChapter < this.totalChapters) {
            this.navigateToChapter(this.currentChapter + 1);
        }
    }

    prevChapter() {
        if (this.currentChapter > 1) {
            this.navigateToChapter(this.currentChapter - 1);
        }
    }

    // ============================================
    // Sidebar Management
    // ============================================

    openSidebar() {
        this.elements.sidebar.classList.add('open');
        this.elements.overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeSidebar() {
        this.elements.sidebar.classList.remove('open');
        this.elements.overlay.classList.remove('active');
        document.body.style.overflow = '';
    }

    toggleSidebar() {
        if (this.elements.sidebar.classList.contains('open')) {
            this.closeSidebar();
        } else {
            this.openSidebar();
        }
    }

    // ============================================
    // Scroll Progress
    // ============================================

    updateProgressBar() {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
        
        if (scrollHeight > 0) {
            const progress = (scrollTop / scrollHeight) * 100;
            this.elements.progressBar.style.width = `${Math.min(progress, 100)}%`;
        }
    }

    // ============================================
    // Event Listeners
    // ============================================

    setupEventListeners() {
        // Audio toggle
        this.elements.audioToggle.addEventListener('click', () => this.toggleAudio());
        
        // Volume slider
        this.elements.volumeSlider.addEventListener('input', (e) => this.changeVolume(e.target.value));
        
        // Theme toggle
        this.elements.themeToggle.addEventListener('click', () => this.toggleTheme());
        
        // Navigation buttons
        document.getElementById('prevChapter').addEventListener('click', () => this.prevChapter());
        document.getElementById('nextChapter').addEventListener('click', () => this.nextChapter());
        document.getElementById('prevChapterBottom').addEventListener('click', () => this.prevChapter());
        document.getElementById('nextChapterBottom').addEventListener('click', () => this.nextChapter());
        
        // Chapter menu button (mobile)
        document.getElementById('chapterMenuButton').addEventListener('click', () => this.toggleSidebar());
        
        // Sidebar toggle
        document.getElementById('sidebarToggle').addEventListener('click', () => this.closeSidebar());
        
        // Overlay click
        this.elements.overlay.addEventListener('click', () => this.closeSidebar());
        
        // Scroll progress
        window.addEventListener('scroll', () => this.updateProgressBar(), { passive: true });
        
        // Keyboard navigation
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                this.prevChapter();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                this.nextChapter();
            } else if (e.key === 'Escape') {
                this.closeSidebar();
            }
        });
        
        // System theme change
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!localStorage.getItem('novel-reader-theme')) {
                this.theme = e.matches ? 'dark' : 'light';
                this.applyTheme();
            }
        });

        // Handle responsive sidebar reset
        window.addEventListener('resize', () => {
            if (window.innerWidth > 1024) {
                this.closeSidebar();
            }
        });
    }
}

// ============================================
// Initialize Application
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    new NovelReader();
});