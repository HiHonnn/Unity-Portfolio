'use strict';
document.body.classList.add('js-ready');
document.getElementById('year').textContent = new Date().getFullYear();

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.getElementById('navigation');
function closeMenu() {
  navigation.classList.remove('is-open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
}
menuButton.addEventListener('click', () => {
  const open = navigation.classList.toggle('is-open');
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
document.addEventListener('click', event => { if (!event.target.closest('.header')) closeMenu(); });

const projects = [...document.querySelectorAll('.project')];
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canAnimate = typeof Element.prototype.animate === 'function';
const motionAnimations = new Map();
let revealObserver;
let filterTimer;
let selectedFilter = 'all';

function stopMotion(element) {
  motionAnimations.get(element)?.cancel();
  motionAnimations.delete(element);
}

function playMotion(element, keyframes, options) {
  stopMotion(element);
  if (!canAnimate || reducedMotion.matches) return;
  const animation = element.animate(keyframes, options);
  motionAnimations.set(element, animation);
  const cleanup = () => {
    if (motionAnimations.get(element) === animation) motionAnimations.delete(element);
  };
  animation.finished.then(cleanup, cleanup);
}

function revealElement(element, delay = 0, duration = 400) {
  playMotion(element, [
    { opacity: 0, translate: '0 16px' },
    { opacity: 1, translate: '0 0' }
  ], { duration, delay, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
}

function filterProjects(filter, { animate = true } = {}) {
  window.clearTimeout(filterTimer);
  filterTimer = undefined;
  projects.forEach(stopMotion);
  selectedFilter = filter;
  filterButtons.forEach(button => {
    const active = button.dataset.filter === filter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const nextProjects = projects.filter(project => filter === 'all' || project.dataset.category === filter);
  const applyFilter = () => {
    projects.forEach(project => { project.hidden = !nextProjects.includes(project); });
    document.getElementById('filter-status').textContent = `${nextProjects.length} projects shown.`;
  };
  const currentProjects = projects.filter(project => !project.hidden);
  const unchanged = currentProjects.length === nextProjects.length && currentProjects.every(project => nextProjects.includes(project));
  if (!animate || !canAnimate || reducedMotion.matches || unchanged) {
    applyFilter();
    return;
  }
  currentProjects.forEach(project => playMotion(project, [
    { opacity: 1 }, { opacity: 0 }
  ], { duration: 120, easing: 'ease-out', fill: 'forwards' }));
  filterTimer = window.setTimeout(() => {
    filterTimer = undefined;
    projects.forEach(stopMotion);
    applyFilter();
    nextProjects.forEach((project, index) => {
      revealObserver?.unobserve(project);
      revealElement(project, index * 35, 300);
    });
  }, 120);
}
filterButtons.forEach(button => button.addEventListener('click', () => filterProjects(button.dataset.filter)));
// A direct project link should also work after a visitor has used the filters.
function revealLinkedProject() {
  if (projects.some(project => `#${project.id}` === location.hash &&
      (project.hidden || (selectedFilter !== 'all' && project.dataset.category !== selectedFilter)))) {
    filterProjects('all', { animate: false });
  }
}
window.addEventListener('hashchange', revealLinkedProject);
document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', () => {
  if (projects.some(project => `#${project.id}` === link.hash &&
      (project.hidden || (selectedFilter !== 'all' && project.dataset.category !== selectedFilter)))) {
    filterProjects('all', { animate: false });
  }
}));
revealLinkedProject();

// Content stays visible without JavaScript, animation support, or an observer.
// Individual translate leaves the featured card's existing rotation intact.
document.querySelectorAll('.hero-copy > *').forEach((element, index) => revealElement(element, index * 55));
const featuredProject = document.querySelector('.hero-visual');
if (featuredProject) revealElement(featuredProject, 110);

if ('IntersectionObserver' in window) {
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      revealObserver.unobserve(entry.target);
      // Filtering owns a project's animation until the selection settles.
      if (filterTimer !== undefined && projects.includes(entry.target)) return;
      revealElement(entry.target);
    });
  }, { threshold: 0.08 });
  document.querySelectorAll('.section-heading, .project-toolbar, .project, .about-grid > div, .contact > .eyebrow, .contact-row, .contact-bottom, .footer')
    .forEach(element => revealObserver.observe(element));
}

function updateMotionPreference() {
  if (!reducedMotion.matches) return;
  motionAnimations.forEach(animation => animation.cancel());
  motionAnimations.clear();
  if (filterTimer !== undefined) filterProjects(selectedFilter, { animate: false });
}
reducedMotion.addEventListener('change', updateMotionPreference);

// Keyboard users should never land on a link that is still fading in.
document.addEventListener('focusin', event => {
  motionAnimations.forEach((animation, element) => {
    if (element.contains(event.target)) {
      // Keep the focused project's links visible if a filter was about to hide them.
      if (filterTimer !== undefined && projects.includes(element)) {
        filterProjects('all', { animate: false });
      } else {
        stopMotion(element);
      }
    }
  });
});

const dialog = document.querySelector('.video-dialog');
const videoContainer = dialog.querySelector('.video-container');
let previousOverflow = '';
document.querySelectorAll('[data-video]').forEach(link => {
  link.addEventListener('click', event => {
    if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const title = `${link.dataset.title} — Gameplay`;
    document.getElementById('video-title').textContent = title;
    document.getElementById('youtube-fallback').href = link.href;
    const iframe = document.createElement('iframe');
    iframe.title = title;
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(link.dataset.video)}?autoplay=1&rel=0`;
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    videoContainer.replaceChildren(iframe);
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
  });
});
dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  const box = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
});
dialog.addEventListener('close', () => {
  videoContainer.replaceChildren();
  document.body.style.overflow = previousOverflow;
});

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        document.querySelectorAll('.nav-link').forEach(link => {
          const current = link.hash === `#${entry.target.id}`;
          link.classList.toggle('current', current);
          if (current) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
        });
      }
    });
  }, {rootMargin: '-15% 0px -55% 0px'});
  document.querySelectorAll('#home, #projects, #about, #contact').forEach(section => observer.observe(section));
}
