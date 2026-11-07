/**
 * Twistys Lightbox & Slideshow Viewer
 */
class LightboxViewer {
  constructor() {
    this.modal = document.getElementById('lightboxModal');
    this.img = document.getElementById('lbMainImage');
    this.title = document.getElementById('lbSetTitle');
    this.counter = document.getElementById('lbCounter');
    this.filmstrip = document.getElementById('lbFilmstrip');
    this.items = [];
    this.currentIndex = 0;
    this.zoomLevel = 1;
    this.slideshowTimer = null;
    this.initEvents();
  }

  initEvents() {
    const closeBtn = document.getElementById('lbCloseBtn');
    const prevBtn = document.getElementById('lbPrevBtn');
    const nextBtn = document.getElementById('lbNextBtn');
    const overlay = document.getElementById('lightboxOverlay');
    const zoomIn = document.getElementById('lbZoomInBtn');
    const zoomOut = document.getElementById('lbZoomOutBtn');
    const slideshowBtn = document.getElementById('lbSlideshowBtn');

    if (closeBtn) closeBtn.onclick = () => this.close();
    if (overlay) overlay.onclick = () => this.close();
    if (prevBtn) prevBtn.onclick = () => this.prev();
    if (nextBtn) nextBtn.onclick = () => this.next();
    if (zoomIn) zoomIn.onclick = () => this.zoom(0.25);
    if (zoomOut) zoomOut.onclick = () => this.zoom(-0.25);
    if (slideshowBtn) slideshowBtn.onclick = () => this.toggleSlideshow();

    window.addEventListener('keydown', (e) => {
      if (this.modal.style.display === 'none') return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowLeft') this.prev();
      if (e.key === 'ArrowRight') this.next();
      if (e.key === ' ') {
        e.preventDefault();
        this.toggleSlideshow();
      }
    });
  }

  open(items, startIndex = 0, title = '') {
    if (!items || items.length === 0) return;
    this.items = items;
    this.currentIndex = startIndex;
    if (this.title) this.title.textContent = title;
    this.modal.style.display = 'flex';
    this.updateImage();
  }

  close() {
    this.modal.style.display = 'none';
    if (this.slideshowTimer) clearInterval(this.slideshowTimer);
    this.slideshowTimer = null;
  }

  updateImage() {
    const item = this.items[this.currentIndex];
    if (!item) return;
    this.img.src = item.url || item.thumb_path || item.file_path;
    if (this.counter) this.counter.textContent = `${this.currentIndex + 1} / ${this.items.length}`;
    this.zoomLevel = 1;
    this.img.style.transform = 'scale(1)';
  }

  next() {
    this.currentIndex = (this.currentIndex + 1) % this.items.length;
    this.updateImage();
  }

  prev() {
    this.currentIndex = (this.currentIndex - 1 + this.items.length) % this.items.length;
    this.updateImage();
  }

  zoom(delta) {
    this.zoomLevel = Math.max(0.5, Math.min(3.5, this.zoomLevel + delta));
    this.img.style.transform = `scale(${this.zoomLevel})`;
  }

  toggleSlideshow() {
    const btn = document.getElementById('lbSlideshowBtn');
    if (this.slideshowTimer) {
      clearInterval(this.slideshowTimer);
      this.slideshowTimer = null;
      if (btn) btn.textContent = '▶ Play';
    } else {
      this.slideshowTimer = setInterval(() => this.next(), 3000);
      if (btn) btn.textContent = '⏸ Pause';
    }
  }
}

window.lightbox = new LightboxViewer();
