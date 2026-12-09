(function () {
  const tg = window.Telegram && window.Telegram.WebApp;
  const isMiniApp = Boolean(tg && (tg.initData || (tg.platform && tg.platform !== 'unknown')));

  if (!isMiniApp) {
    window.tgMiniApp = {
      active: false,
      getInitData: () => '',
      haptic: () => {},
      syncBackButton: () => {},
      syncClosingConfirmation: () => {},
    };
    return;
  }

  try {
    tg.ready();
    tg.expand();
    tg.setHeaderColor?.('#ffffff');
    tg.setBackgroundColor?.('#f5f5f7');
  } catch (_) {}

  document.body.classList.add('is-telegram-miniapp');

  const LAYER_IDS = ['checkoutModal', 'productModal', 'cartModal', 'filterDrawer'];

  function getTopOpenLayer() {
    for (const id of LAYER_IDS) {
      const el = document.getElementById(id);
      if (el && el.classList.contains('open')) return el;
    }
    return null;
  }

  function closeLayerElement(el) {
    if (!el) return;
    const closeBtn = el.querySelector('#closeCheckout, #closeProduct, #closeCart, #closeFilters');
    if (closeBtn) {
      closeBtn.click();
      return;
    }
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
  }

  function syncBackButton() {
    if (!tg.BackButton) return;
    const hasOpenLayer = Boolean(getTopOpenLayer());
    const isSubPage = location.pathname !== '/' && location.pathname !== '/miniapp';
    if (hasOpenLayer || isSubPage) {
      tg.BackButton.show();
    } else {
      tg.BackButton.hide();
    }
  }

  if (tg.BackButton) {
    tg.BackButton.onClick(() => {
      const top = getTopOpenLayer();
      if (top) {
        closeLayerElement(top);
        syncBackButton();
      } else if (location.pathname !== '/' && location.pathname !== '/miniapp') {
        location.href = '/';
      }
    });
  }

  function haptic(type = 'light') {
    try {
      if (!tg.HapticFeedback) return;
      if (type === 'success' || type === 'error' || type === 'warning') {
        tg.HapticFeedback.notificationOccurred(type);
      } else {
        tg.HapticFeedback.impactOccurred(type);
      }
    } catch (_) {}
  }

  function syncClosingConfirmation(enabled) {
    try {
      if (enabled) tg.enableClosingConfirmation?.();
      else tg.disableClosingConfirmation?.();
    } catch (_) {}
  }

  syncBackButton();

  window.tgMiniApp = {
    active: true,
    tg,
    getInitData: () => tg.initData || '',
    haptic,
    syncBackButton,
    syncClosingConfirmation,
  };
})();
