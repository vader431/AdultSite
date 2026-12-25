/**
 * Studio Archive Lightbox Component
 * High-performance fullscreen photo viewer with keyboard shortcuts, drag-to-pan, wheel zoom & filmstrip navigation
 */
class Lightbox {
  constructor() {
    this.modal = document.getElementById('lightboxModal');
    this.overlay = document.getElementById('lightboxOverlay');
    this.mainImage = document.getElementById('lbMainImage');
    this.imageWrapper = document.getElementById('lbImageWrapper');
    this.setTitle = document.getElementById('lbSetTitle');
    this.counter = document.getElementById('lbCounter');
    this.prevBtn = document.getElementById('lbPrevBtn');
    this.nextBtn = document.getElementById('lbNextBtn');
    this.closeBtn = document.getElementById('lbCloseBtn');
    this.filmstrip = document.getElementById('lbFilmstrip');
    this.zoomInBtn = document.getElementById('lbZoomInBtn');
    this.zoomOutBtn = document.getElementById('lbZoomOutBtn');
    this.slideshowBtn = document.getElementById('lbSlideshowBtn');
    this.fullscreenBtn = document.getElementById('lbFullscreenBtn');
    this.injectPinZoneSelector();

    this.photos = [];
    this.currentIndex = 0;
    this.zoomLevel = 1;
    this.panX = 0;
    this.panY = 0;
    this.isDragging = false;
    this.startX = 0;
    this.startY = 0;
    this.slideshowTimer = null;

    // Mobile touch
    this.touchStartX = 0;
    this.touchStartY = 0;

    this.bindEvents();
  }

  bindEvents() {
    this.closeBtn.addEventListener('click', () => this.close());
    this.overlay.addEventListener('click', () => this.close());
    this.prevBtn.addEventListener('click', () => this.prev());
    this.nextBtn.addEventListener('click', () => this.next());

    this.zoomInBtn.addEventListener('click', () => this.zoom(0.3));
    this.zoomOutBtn.addEventListener('click', () => this.zoom(-0.3));
    this.slideshowBtn.addEventListener('click', () => this.toggleSlideshow());
    this.fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());

    // Mouse Wheel Zoom
    this.imageWrapper.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.25 : -0.25;
      this.zoom(delta);
    }, { passive: false });

    // Double-click to toggle 2x zoom or reset
    this.mainImage.addEventListener('dblclick', (e) => {
      if (this.zoomLevel > 1.1) {
        this.resetTransform();
      } else {
        this.zoomLevel = 2.0;
        this.applyTransform();
      }
    });

    // Drag to Pan when zoomed
    this.imageWrapper.addEventListener('mousedown', (e) => {
      if (this.zoomLevel > 1) {
        this.isDragging = true;
        this.startX = e.clientX - this.panX;
        this.startY = e.clientY - this.panY;
        this.imageWrapper.style.cursor = 'grabbing';
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDragging && this.zoomLevel > 1) {
        this.panX = e.clientX - this.startX;
        this.panY = e.clientY - this.startY;
        this.applyTransform();
      }
    });

    window.addEventListener('mouseup', () => {
      if (this.isDragging) {
        this.isDragging = false;
        this.imageWrapper.style.cursor = this.zoomLevel > 1 ? 'grab' : 'default';
      }
    });

    // Touch Swipe Gestures for Mobile
    this.imageWrapper.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        this.touchStartX = e.touches[0].clientX;
        this.touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });

    this.imageWrapper.addEventListener('touchend', (e) => {
      if (this.zoomLevel > 1) return; // Don't swipe if zoomed in
      const touchEndX = e.changedTouches[0].clientX;
      const touchEndY = e.changedTouches[0].clientY;
      const diffX = touchEndX - this.touchStartX;
      const diffY = touchEndY - this.touchStartY;

      if (Math.abs(diffX) > 50 && Math.abs(diffY) < 40) {
        if (diffX < 0) this.next();
        else this.prev();
      }
    }, { passive: true });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen()) return;

      if (e.key === 'ArrowRight' || e.key === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        this.next();
      } else if (e.key === 'ArrowLeft' || e.key === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        this.prev();
      } else if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        this.toggleSlideshow();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        this.zoom(0.3);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        this.zoom(-0.3);
      } else if (e.key === '0') {
        e.preventDefault();
        this.resetTransform();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        this.toggleFullscreen();
      }
    });
  }

  injectPinZoneSelector() {
    if (!this.fullscreenBtn || !this.fullscreenBtn.parentElement || document.getElementById('lbPinZoneSelect')) return;
    const sel = document.createElement('select');
    sel.id = 'lbPinZoneSelect';
    sel.title = 'Pin current photo to Performer Silhouette Studio Zone';
    sel.style.cssText = 'padding:5px 8px;border-radius:6px;background:rgba(15,23,42,0.88);border:1px solid rgba(0,229,255,0.4);color:#67e8f9;font-size:11.5px;font-weight:600;cursor:pointer;margin-right:6px;';
    sel.innerHTML = `
      <option value="">📐 Pin to Zone...</option>
      <option value="fullBodyFront">Full Body (Front)</option>
      <option value="fullBodyBack">Full Body (Back)</option>
      <option value="bust">Bust Close-Up</option>
      <option value="thighs">Thighs / Hips</option>
      <option value="intimateResting">Intimate (Typical / Resting)</option>
      <option value="intimateSpread">Intimate (Spread Close-Up)</option>
    `;
    sel.addEventListener('change', async () => {
      const zone = sel.value;
      sel.value = '';
      if (!zone) return;
      const curPhoto = this.photos[this.currentIndex] || {};
      const imgUrl = curPhoto.relative_path || curPhoto.url || curPhoto.thumb_path || (this.mainImage && this.mainImage.src) || '';
      const slug = window.currentModelData?.slug
        || window._silhouetteStudioCtx?.model?.slug
        || window.currentSetData?.models?.[0]?.slug
        || window.currentSetData?.model_slug
        || 'default';
      if (typeof window.pinPhotoToSilhouetteZone === 'function') {
        await window.pinPhotoToSilhouetteZone(slug, zone, imgUrl);
      }
    });
    this.fullscreenBtn.parentElement.insertBefore(sel, this.fullscreenBtn);
  }

  isOpen() {
    return Boolean(this.modal && this.modal.style.display !== 'none' && this.modal.style.display !== '');
  }

  open(photos, startIndex = 0, title = 'Photo Set', options = {}) {
    this.photos = photos;
    this.currentIndex = startIndex;
    this.isMonochrome = Boolean(
      options?.isMonochrome ||
      (document.body && document.body.classList.contains('catalog-monochrome-mode')) ||
      (Array.isArray(photos) && photos.length > 0 && photos.every(p => p && p.is_missing))
    );
    this.setTitle.textContent = title;
    this.resetTransform();
    this.modal.classList.toggle('is-monochrome', this.isMonochrome);
    this.modal.style.display = 'flex';
    this.modal.setAttribute('tabindex', '-1');
    try { this.modal.focus(); } catch (_) {}
    document.body.style.overflow = 'hidden';

    this.renderFilmstrip();
    this.updateImage();
  }

  close() {
    this.modal.style.display = 'none';
    this.modal.classList.remove('is-monochrome');
    this.isMonochrome = false;
    document.body.style.overflow = '';
    this.stopSlideshow();
    this.resetTransform();
  }

  renderFilmstrip() {
    this.filmstrip.innerHTML = '';
    this.photos.forEach((photo, idx) => {
      const thumb = document.createElement('div');
      thumb.className = `filmstrip-thumb ${idx === this.currentIndex ? 'active' : ''}`;
      thumb.dataset.index = idx;
      
      const img = document.createElement('img');
      img.src = photo.thumb_path || photo.relative_path || photo.url;
      img.alt = `Thumb ${idx + 1}`;
      img.loading = 'lazy';
      if (this.isMonochrome || photo.is_missing) {
        img.classList.add('is-missing');
      }

      thumb.appendChild(img);
      thumb.addEventListener('click', () => {
        this.goTo(idx);
      });
      this.filmstrip.appendChild(thumb);
    });
  }

  updateImage() {
    if (this.photos.length === 0) return;
    const photo = this.photos[this.currentIndex];

    this.counter.textContent = `${this.currentIndex + 1} / ${this.photos.length}`;
    this.mainImage.src = photo.relative_path || photo.url;
    this.mainImage.classList.toggle('is-missing', Boolean(this.isMonochrome || photo.is_missing));
    this.resetTransform();

    // Update filmstrip active state
    const thumbs = this.filmstrip.querySelectorAll('.filmstrip-thumb');
    thumbs.forEach((t, idx) => {
      if (idx === this.currentIndex) {
        t.classList.add('active');
        t.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      } else {
        t.classList.remove('active');
      }
    });
  }

  next() {
    if (this.photos.length <= 1) return;
    this.currentIndex = (this.currentIndex + 1) % this.photos.length;
    this.updateImage();
  }

  prev() {
    if (this.photos.length <= 1) return;
    this.currentIndex = (this.currentIndex - 1 + this.photos.length) % this.photos.length;
    this.updateImage();
  }

  goTo(idx) {
    if (idx >= 0 && idx < this.photos.length) {
      this.currentIndex = idx;
      this.updateImage();
    }
  }

  zoom(delta) {
    this.zoomLevel = Math.max(0.5, Math.min(3.5, this.zoomLevel + delta));
    if (this.zoomLevel <= 1) {
      this.panX = 0;
      this.panY = 0;
    }
    this.applyTransform();
  }

  resetTransform() {
    this.zoomLevel = 1;
    this.panX = 0;
    this.panY = 0;
    this.applyTransform();
  }

  applyTransform() {
    this.mainImage.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoomLevel})`;
    this.imageWrapper.style.cursor = this.zoomLevel > 1 ? 'grab' : 'default';
  }

  toggleSlideshow() {
    if (this.slideshowTimer) {
      this.stopSlideshow();
    } else {
      this.startSlideshow();
    }
  }

  startSlideshow() {
    this.slideshowBtn.textContent = '⏸ Pause';
    this.slideshowBtn.style.background = 'var(--accent-ruby)';
    this.slideshowTimer = setInterval(() => {
      this.next();
    }, 2800);
  }

  stopSlideshow() {
    if (this.slideshowTimer) {
      clearInterval(this.slideshowTimer);
      this.slideshowTimer = null;
    }
    this.slideshowBtn.textContent = '▶ Play';
    this.slideshowBtn.style.background = '';
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      this.modal.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }
}

window.lightbox = new Lightbox();
