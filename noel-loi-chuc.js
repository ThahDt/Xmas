(() => {
  'use strict';

  // Keep the wishes in the same order as the wrapped gifts around the tree.
  const wishes = [
    {
      wrapping: 'đỏ', color: '#873849', title: 'Một đêm thật ấm',
      message: 'Chúc bạn có một bữa cơm Giáng sinh thật ấm. Nếu năm nay phải đón lễ xa nhà, mong khi điện thoại sáng lên, bạn được nghe đúng giọng mình đang nhớ.'
    },
    {
      wrapping: 'xanh lá', color: '#2b5a4c', title: 'Hẹn một buổi gặp nhau',
      message: 'Mong cái hẹn “hôm nào gặp nhé” của bạn và một người bạn cũ sớm thành một buổi chiều ngồi bên nhau. Chúc hai bạn mải kể chuyện đến lúc cà phê nguội mà vẫn chưa muốn về.'
    },
    {
      wrapping: 'xanh dương', color: '#405977', title: 'Gửi bạn của năm tới',
      message: 'Bạn còn nhớ điều mình từng muốn thử mà cứ để dành mãi không? Chúc bạn năm tới đủ can đảm để bắt đầu, và có một người hào hứng nói “Đi thôi, tớ đi cùng!”'
    }
  ];

  const page = document.getElementById('christmas-scene');
  const canvas = document.getElementById('tree-canvas');
  const dialog = document.createElement('dialog');
  dialog.className = 'wish-letter';
  dialog.setAttribute('aria-labelledby', 'wish-title');
  dialog.setAttribute('aria-describedby', 'wish-message');
  dialog.innerHTML = `
    <article class="wish-paper">
      <div class="wish-ribbon" aria-hidden="true"><svg><use href="#spark"/></svg></div>
      <p class="wish-date">Giáng sinh 2026</p>
      <h2 id="wish-title"></h2>
      <p id="wish-message"></p>
      <p class="wish-signature">Thah Dt</p>
      <div class="wish-footer">
        <button class="wish-close" type="button" autofocus>Gấp thiệp</button>
        <span class="wish-gesture-hint">Nắm tay để gấp thiệp</span>
      </div>
    </article>`;
  page.append(dialog);

  const giftKeys = document.createElement('div');
  giftKeys.className = 'wish-gift-keys';
  giftKeys.setAttribute('role', 'group');
  giftKeys.setAttribute('aria-label', 'Hộp quà dưới cây thông');
  wishes.forEach((wish, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Mở hộp quà ' + wish.wrapping;
    button.addEventListener('click', () => open(index, button));
    giftKeys.append(button);
  });
  document.getElementById('star-trigger').after(giftKeys);

  const title = dialog.querySelector('#wish-title');
  const message = dialog.querySelector('#wish-message');
  let returnFocus = canvas;

  function open(index, returnFocusTo = canvas) {
    const wish = wishes[index];
    if (!wish || dialog.open || page.inert || page.dataset.view !== 'tree') return;
    returnFocus = returnFocusTo;
    title.textContent = wish.title;
    message.textContent = wish.message;
    dialog.style.setProperty('--wish-ink', wish.color);
    dialog.showModal();
    window.dispatchEvent(new CustomEvent('noel:wish-open', {detail: {index}}));
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  dialog.querySelector('.wish-close').addEventListener('click', close);
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const target = returnFocus?.getClientRects().length ? returnFocus : canvas;
    target.focus({preventScroll: true});
    window.dispatchEvent(new Event('noel:wish-close'));
  });

  window.NoelWishes = {open, close, get isOpen() { return dialog.open; }};
})();
