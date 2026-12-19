const categories = { fur: '모피', jewelry: '주얼리', other: '기타 프리미엄' };
const money = new Intl.NumberFormat('ko-KR');
const status = document.querySelector('#status');
const grid = document.querySelector('#grid');
const listing = document.querySelector('#listing');
const detail = document.querySelector('#detail');
const buttons = [...document.querySelectorAll('[data-category]')];
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const mediaPattern = /^(?:assets\/|\.\.\/products\/)(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:webp|jpg|jpeg|png|mp4)$/i;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function valid(product) {
  return product && slugPattern.test(product.slug) && typeof product.name === 'string' && product.name.trim() &&
    Object.hasOwn(categories, product.category) && Number.isSafeInteger(product.price) && product.price > 0 &&
    mediaPattern.test(product.image) && (!product.existingPage || slugPattern.test(product.existingPage));
}

function cover(product) {
  const image = element('img', '', 'cover');
  image.src = product.image;
  image.alt = product.name;
  image.loading = 'lazy';
  return image;
}

function addPrice(parent, product) {
  parent.append(element('p', money.format(product.price) + '원', 'price'));
  if (product.category === 'fur' || product.price >= 1000000) {
    parent.append(element('p', '매장 착용 후 구매 권장', 'hint'));
  }
}

function showCards(products, category) {
  const items = products.filter(product => category === 'all' || product.category === category);
  grid.replaceChildren();
  for (const product of items) {
    const card = element('a', '', 'card');
    card.href = product.existingPage ? '../products/' + product.existingPage + '/' : './?product=' + product.slug;
    card.append(cover(product), element('p', categories[product.category], 'label'), element('h2', product.name));
    addPrice(card, product);
    grid.append(card);
  }
  status.textContent = items.length ? items.length + '개 상품' : '현재 이 카테고리에 공개된 상품이 없습니다.';
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category === category));
}

function showDetail(product) {
  listing.hidden = true;
  document.querySelector('#intro').hidden = true;
  detail.hidden = false;
  document.title = product.name + ' | GRVN 프리미엄 셀렉션';
  const back = element('a', '← 프리미엄 셀렉션', 'back');
  back.href = './';
  const layout = element('div', '', 'detail-grid');
  const body = element('div');
  body.append(element('p', categories[product.category], 'label'), element('h1', product.name));
  addPrice(body, product);
  if (product.description) body.append(element('p', product.description, 'description'));
  const visit = element('a', '매장 방문 안내', 'action');
  visit.href = '#visit';
  body.append(visit);
  layout.append(cover(product), body);
  detail.append(back, layout);
  const photos = [
    { path: product.editorial, label: '착용 모습' },
    { path: product.closeup, label: '소재와 마감' }
  ].filter(photo => mediaPattern.test(photo.path));
  if (photos.length) {
    const gallery = element('section', '', 'gallery');
    gallery.setAttribute('aria-label', '착용과 디테일 사진');
    for (const photo of photos) {
      const figure = element('figure');
      const image = element('img');
      image.src = photo.path;
      image.alt = product.name + ' ' + photo.label;
      image.loading = 'lazy';
      figure.append(image, element('figcaption', photo.label));
      gallery.append(figure);
    }
    detail.append(gallery);
  }
  if (mediaPattern.test(product.video)) {
    const video = element('video', '', 'media');
    video.src = product.video;
    video.poster = product.image;
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('aria-label', product.name + ' 영상');
    detail.append(video);
  }
}

async function start() {
  try {
    const response = await fetch('./catalog.json', {cache: 'no-cache'});
    if (!response.ok) throw new Error('catalog');
    const products = await response.json();
    if (!Array.isArray(products) || products.some(product => !valid(product)) ||
        new Set(products.map(product => product.slug)).size !== products.length) throw new Error('product data');
    const slug = new URLSearchParams(location.search).get('product');
    const product = products.find(item => item.slug === slug);
    if (product && !product.existingPage) return showDetail(product);
    for (const button of buttons) button.addEventListener('click', () => showCards(products, button.dataset.category));
    showCards(products, 'all');
    if (slug && !product) status.textContent = '이 상품의 공개가 종료되었거나 주소가 변경되었습니다.';
  } catch {
    status.textContent = '상품 정보를 불러오지 못했습니다. 잠시 후 다시 열어 주세요.';
  }
}
start();
