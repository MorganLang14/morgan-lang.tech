document.addEventListener('DOMContentLoaded', () => {
    // Visitors who ask their device for less motion get still versions of the animations
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Find the terminal text area and its wrapper
    const terminalLine = document.querySelector('.terminal-line');
    const terminalText = document.querySelector('.terminal-text');

    if (terminalLine && terminalText) {
        const phrases = terminalLine.getAttribute('data-words').split(',');
        let index = 0;

        // Type each character one by one to simulate a terminal prompt
        const typeText = (text, onComplete) => {
            terminalText.textContent = '';
            let i = 0;

            const tick = () => {
                if (i < text.length) {
                    terminalText.textContent += text.charAt(i);
                    i += 1;
                    window.setTimeout(tick, 45);
                } else if (onComplete) {
                    window.setTimeout(onComplete, 700);
                }
            };

            tick();
        };

        // Erase the current text one character at a time
        const eraseText = (onComplete) => {
            let current = terminalText.textContent;

            const tick = () => {
                if (current.length > 0) {
                    current = current.slice(0, -1);
                    terminalText.textContent = current;
                    window.setTimeout(tick, 28);
                } else if (onComplete) {
                    onComplete();
                }
            };

            tick();
        };

        // Cycle through the available terminal phrases until the visitor takes over the prompt
        const runCycle = () => {
            if (terminalLine.hidden) {
                return;
            }

            const phrase = phrases[index].trim();
            index = (index + 1) % phrases.length;

            eraseText(() => {
                typeText(phrase, () => {
                    window.setTimeout(runCycle, 1400);
                });
            });
        };

        if (reduceMotion.matches) {
            terminalText.textContent = phrases[0].trim();
        } else {
            index = 1 % phrases.length;
            typeText(phrases[0].trim(), () => {
                window.setTimeout(runCycle, 1200);
            });
        }
    }

    // Closing the terminal shrinks it away, scrolls on to the next section, then puts it back for the way up
    const terminalWindow = document.querySelector('.terminal-window');
    const terminalClose = document.querySelector('.terminal-button.is-close');
    if (terminalWindow && terminalClose) {
        terminalClose.addEventListener('click', (event) => {
            if (reduceMotion.matches) {
                return;
            }
            event.preventDefault();
            const target = document.querySelector(terminalClose.getAttribute('href'));
            terminalWindow.classList.add('is-closing');
            window.setTimeout(() => {
                target?.scrollIntoView();
                history.replaceState(null, '', terminalClose.getAttribute('href'));
                window.setTimeout(() => terminalWindow.classList.remove('is-closing'), 1000);
            }, 250);
        });
    }

    // Working prompt: visitors can type commands to look around the site
    const terminalBody = document.querySelector('.terminal-body');
    const terminalLog = document.querySelector('.terminal-log');
    const terminalForm = document.querySelector('.terminal-form');
    const terminalInput = document.querySelector('.terminal-input');
    const terminalStart = document.querySelector('.terminal-start');
    if (terminalBody && terminalLine && terminalLog && terminalForm && terminalInput && terminalStart) {
        const pageText = (root, selector) => root.querySelector(selector)?.textContent.trim() || '';
        const typed = [];
        let typedIndex = 0;

        const print = (text, className) => {
            const line = document.createElement('p');
            line.className = className;
            // textContent, never innerHTML, so nothing a visitor types can run as code
            line.textContent = text;
            terminalLog.append(line);
        };

        const goTo = (id) => () => {
            terminalInput.blur();
            document.getElementById(id)?.scrollIntoView();
            return `Opening ${id}...`;
        };

        const openLink = (name, selector) => () => {
            const link = document.querySelector(selector);
            if (!link) {
                return `${name} is not available.`;
            }
            window.open(link.href, '_blank', 'noopener,noreferrer');
            return `Opening ${name} in a new tab...`;
        };

        // Job and certification answers are read from the page, so they always match it
        const commands = {
            help: () => [
                'whoami       who I am and what I do',
                'jobs         where I have worked',
                'certs        my certifications',
                'linkedin     message me',
                'github       see this site\'s code',
                'clear, exit  tidy up, or close the terminal',
                'Sections:    experience, about, photos, contact',
            ].join('\n'),
            whoami: () => `Morgan Lang\n${pageText(document, '.role.is-current h4')}\n${pageText(document, '.role.is-current .role-org')}`,
            jobs: () => Array.from(document.querySelectorAll('.role-timeline .role'))
                .map((role) => `${pageText(role, '.role-date')}\n  ${pageText(role, 'h4')}, ${pageText(role, '.role-org')}`)
                .join('\n'),
            certs: () => Array.from(document.querySelectorAll('.certification-slide'))
                .map((cert) => `${pageText(cert, '.badge-code')}  ${pageText(cert, 'h4')}`)
                .join('\n'),
            experience: goTo('experience'),
            about: goTo('about'),
            photos: goTo('photos'),
            contact: goTo('contact'),
            linkedin: openLink('LinkedIn', '.contact-link[href*="linkedin.com"]'),
            github: openLink('GitHub', '.contact-link[href*="github.com"]'),
            clear: () => {
                terminalLog.replaceChildren();
                return '';
            },
            exit: () => {
                terminalInput.blur();
                terminalClose?.click();
                return 'logout';
            },
            ls: () => 'experience  about  photos  contact',
            sudo: () => 'visitor is not in the sudoers file. This incident will be reported.',
        };

        // Swap the typed-out phrases for the real prompt
        const startPrompt = () => {
            if (terminalForm.hidden) {
                terminalLine.hidden = true;
                terminalStart.hidden = true;
                terminalLog.hidden = false;
                terminalForm.hidden = false;
            }
            terminalInput.focus({ preventScroll: true });
        };

        terminalStart.hidden = false;
        terminalStart.addEventListener('click', startPrompt);

        // Clicking anywhere in the window works too, unless the visitor is selecting text to copy
        terminalBody.addEventListener('click', () => {
            if (!window.getSelection()?.toString()) {
                startPrompt();
            }
        });

        terminalForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const entry = terminalInput.value.trim();
            terminalInput.value = '';
            if (!entry) {
                return;
            }

            typed.push(entry);
            typedIndex = typed.length;
            print(`~ $ ${entry}`, 'terminal-entry');

            const name = entry.toLowerCase().split(/\s+/)[0];
            const reply = Object.hasOwn(commands, name)
                ? commands[name]()
                : `${name}: command not found. Type help to see what works.`;
            if (reply) {
                print(reply, 'terminal-reply');
            }
            terminalLog.scrollTop = terminalLog.scrollHeight;

            // Keep the prompt on screen on short displays, unless the command has moved on to another section
            if (document.activeElement === terminalInput) {
                terminalForm.scrollIntoView({ block: 'nearest' });
            }
        });

        // Up and down arrows step back through earlier commands
        terminalInput.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                typedIndex = Math.min(Math.max(typedIndex + (event.key === 'ArrowUp' ? -1 : 1), 0), typed.length);
                terminalInput.value = typed[typedIndex] || '';
            }
        });
    }

    // Keep the CSS navbar height in sync so anchored sections are not hidden behind the sticky bar
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        const syncNavHeight = () => {
            document.documentElement.style.setProperty('--nav-height', `${navbar.offsetHeight}px`);
        };
        syncNavHeight();
        window.addEventListener('resize', syncNavHeight);

        // Give the navbar a backing once the page has scrolled off the home photo's sky
        const syncScrolled = () => {
            navbar.classList.toggle('is-scrolled', window.scrollY > 8);
        };
        syncScrolled();
        window.addEventListener('scroll', syncScrolled, { passive: true });
    }

    // Load the other section photos once the page itself has finished loading
    const backdrop = document.querySelector('.backdrop');
    if (backdrop) {
        const loadBackdrops = () => backdrop.classList.add('is-loaded');
        if (document.readyState === 'complete') {
            loadBackdrops();
        } else {
            window.addEventListener('load', loadBackdrops);
        }
    }
    const backdropLayers = Array.from(document.querySelectorAll('.backdrop-layer'));

    // Highlight the menu link and show the photo for whichever section is in the middle of the screen
    const navLinks = Array.from(document.querySelectorAll('.navbar-nav .nav-link[href^="#"]'));
    const sections = navLinks
        .map((link) => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);

    if (sections.length > 0 && 'IntersectionObserver' in window) {
        const setActive = (id) => {
            navLinks.forEach((link) => {
                const isActive = link.getAttribute('href') === `#${id}`;
                link.classList.toggle('active', isActive);
                if (isActive) {
                    link.setAttribute('aria-current', 'true');
                } else {
                    link.removeAttribute('aria-current');
                }
            });

            backdropLayers.forEach((layer) => {
                layer.classList.toggle('is-active', layer.dataset.section === id);
            });
        };

        const spy = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    setActive(entry.target.id);
                }
            });
        }, { rootMargin: '-50% 0px -50% 0px' });

        sections.forEach((section) => spy.observe(section));
    }

    // Open grid photos full size in the viewer, with buttons and arrow keys to move between them
    const photoViewer = document.querySelector('.photo-viewer');
    const photoLinks = Array.from(document.querySelectorAll('.photo-grid .photo-link'));
    if (photoViewer && photoLinks.length > 0 && typeof photoViewer.showModal === 'function') {
        const viewerImage = photoViewer.querySelector('.photo-viewer-image');
        let photoIndex = 0;

        const showPhoto = (index) => {
            photoIndex = (index + photoLinks.length) % photoLinks.length;
            const link = photoLinks[photoIndex];
            viewerImage.src = link.getAttribute('href');
            viewerImage.alt = link.querySelector('img')?.getAttribute('alt') || '';
        };

        photoLinks.forEach((link, index) => {
            link.addEventListener('click', (event) => {
                event.preventDefault();
                showPhoto(index);
                photoViewer.showModal();
            });
        });

        // With only one photo there is nothing to step through
        photoViewer.querySelectorAll('.photo-viewer-button.is-prev, .photo-viewer-button.is-next').forEach((button) => {
            button.hidden = photoLinks.length < 2;
        });

        photoViewer.querySelector('.photo-viewer-button.is-close')?.addEventListener('click', () => photoViewer.close());
        photoViewer.querySelector('.photo-viewer-button.is-prev')?.addEventListener('click', () => showPhoto(photoIndex - 1));
        photoViewer.querySelector('.photo-viewer-button.is-next')?.addEventListener('click', () => showPhoto(photoIndex + 1));

        // Clicking the dark area around the photo closes the viewer
        photoViewer.addEventListener('click', (event) => {
            if (event.target === photoViewer) {
                photoViewer.close();
            }
        });

        photoViewer.addEventListener('keydown', (event) => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                showPhoto(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
            }
        });
    }

    // Manage the certification carousel so it can be controlled by buttons, dots and arrow keys, with autoplay that can be paused
    const certificationCarousel = document.querySelector('.certification-carousel');
    if (certificationCarousel) {
        const slides = Array.from(certificationCarousel.querySelectorAll('.certification-slide'));
        const prevButton = document.querySelector('.certification-nav.is-prev');
        const nextButton = document.querySelector('.certification-nav.is-next');
        const toggleButton = document.querySelector('.certification-nav.is-toggle');
        const dotsContainer = document.querySelector('.certification-dots');
        let currentIndex = 0;
        let autoplayTimer = null;
        // Visitors who ask for less motion start with the carousel paused, but can still press play
        let isPaused = reduceMotion.matches;

        // Show the selected slide and update the active dot state, while keeping the neighbouring cards in the background
        const updateCarousel = () => {
            slides.forEach((slide, index) => {
                const isActive = index === currentIndex;
                const isPrev = index === (currentIndex - 1 + slides.length) % slides.length;
                const isNext = index === (currentIndex + 1) % slides.length;

                slide.classList.toggle('is-active', isActive);
                slide.classList.toggle('is-prev', isPrev);
                slide.classList.toggle('is-next', isNext);
                slide.classList.toggle('is-hidden', !isActive && !isPrev && !isNext);
            });

            if (dotsContainer) {
                dotsContainer.querySelectorAll('.certification-dot').forEach((dot, index) => {
                    dot.classList.toggle('is-active', index === currentIndex);
                });
            }
        };

        // Advance every 7 seconds unless paused; each call starts the wait again from zero
        const restartAutoplay = () => {
            window.clearInterval(autoplayTimer);
            if (!isPaused) {
                autoplayTimer = window.setInterval(() => showSlide(currentIndex + 1), 7000);
            }
        };

        // Move to the requested slide while wrapping around at the ends
        const showSlide = (index) => {
            currentIndex = (index + slides.length) % slides.length;
            updateCarousel();
            restartAutoplay();
        };

        // Keep the pause/play button's icon and label in step with the carousel
        const setPaused = (paused) => {
            isPaused = paused;
            toggleButton?.classList.toggle('is-paused', paused);
            toggleButton?.setAttribute('aria-label', `${paused ? 'Play' : 'Pause'} certification slideshow`);
            restartAutoplay();
        };

        if (slides.length > 1) {
            if (dotsContainer) {
                slides.forEach((_, index) => {
                    const dot = document.createElement('button');
                    dot.type = 'button';
                    dot.className = 'certification-dot';
                    dot.setAttribute('aria-label', `Show certification ${index + 1}`);
                    dot.addEventListener('click', () => {
                        showSlide(index);
                    });
                    dotsContainer.appendChild(dot);
                });
            }

            prevButton?.addEventListener('click', () => {
                showSlide(currentIndex - 1);
            });

            nextButton?.addEventListener('click', () => {
                showSlide(currentIndex + 1);
            });

            toggleButton?.addEventListener('click', () => setPaused(!isPaused));
            setPaused(isPaused);

            // Arrow keys only work while one of the carousel's own buttons has focus
            document.querySelector('.certification-controls')?.addEventListener('keydown', (event) => {
                if (event.key === 'ArrowLeft') {
                    event.preventDefault();
                    showSlide(currentIndex - 1);
                }

                if (event.key === 'ArrowRight') {
                    event.preventDefault();
                    showSlide(currentIndex + 1);
                }
            });
        }

        updateCarousel();
    }
});
