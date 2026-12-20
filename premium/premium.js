'use strict';
const categories={fur:'모피',jewelry:'주얼리',other:'가죽 · 기타 프리미엄'},money=new Intl.NumberFormat('ko-KR');
const $=s=>document.querySelector(s), status=$('#status'),grid=$('#grid'),listing=$('#listing'),detail=$('#detail'),buttons=[...document.querySelectorAll('[data-category]')];
const slugPattern=/^[a-z0-9]+(?:-[a-z0-9]+)*$/,mediaPattern=/^(?:assets\/|\.\.\/products\/)(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:webp|jpg|jpeg|png|mp4)$/i;
function el(tag,text='',cls=''){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n}
function valid(p){return p&&slugPattern.test(p.slug)&&typeof p.name==='string'&&p.name&&Object.hasOwn(categories,p.category)&&Number.isSafeInteger(p.price)&&p.price>0&&mediaPattern.test(p.image)&&(!p.existingPage||slugPattern.test(p.existingPage))}
function img(src,alt,cls=''){const x=el('img','',cls);x.src=src;x.alt=alt;x.loading='lazy';return x}
function link(label,url,cls='action'){const n=el('a',label,cls);n.href=url;return n}
function price(p){return el('p',money.format(p.price)+'원','price')}
function cards(products,category){
 const items=products.filter(p=>category==='all'||(category==='fur'?(p.category==='fur'||!!p.views):p.category===category));
 grid.replaceChildren();for(const p of items){
  const c=link('',p.existingPage&&!p.views?'../products/'+p.existingPage+'/':'./?product='+encodeURIComponent(p.slug),'card');
  c.append(img(p.image,p.name,'cover'),el('p',categories[p.category],'label'),el('h2',p.name),price(p),el('span',p.detailImage?'상품 상세페이지 보기 →':'상품 보기 →','card-detail'));grid.append(c);
 }
 status.textContent=items.length?items.length+'개 상품':'현재 공개된 상품이 없습니다.';
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
}
function addField(form,label,name,type,opts={}){const g=el('label',label,'field');const i=el('input');i.name=name;i.type=type;i.required=true;Object.assign(i,opts);g.append(i);form.append(g);return i}
async function fetchJSON(url,opts){const r=await fetch(url,{...opts,cache:'no-store'});const j=await r.json();if(!r.ok||!j.success)throw Error('서버 요청을 완료하지 못했습니다.');return j}
const cfg=window.GRVN_PREMIUM_CHECKOUT;
async function getLive(p){
 const j=await fetchJSON(cfg.apiBase+'/api/products/'+encodeURIComponent(p.slug));const v=j.product;
 if(!v||v.slug!==p.slug||v.status!=='active'||Number(v.price)!==p.price||Number(v.stock)<=0)throw Error('상품 판매 상태·가격·재고 확인이 필요합니다.');
 const options=(Array.isArray(v.options)?v.options:[]).filter(o=>o.option_name&&o.option_value&&Number(o.stock)>0&&Number(o.additional_price||0)===0);
 if(!options.length)throw Error('판매 가능 옵션이 없습니다.');return options
}
function post(path,data){return fetchJSON(cfg.apiBase+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})}
const pendingKey='grvn-premium-pending';
async function verify(id){const j=await post('/api/payments/verify',{order_no:id,payment_id:id});if(!j.success)throw Error('결제 검증에 실패했습니다.');sessionStorage.removeItem(pendingKey);return id}
async function paymentForm(p,host){
 const notice=el('p','온라인 구매는 재고·사이즈 확인 후 오픈됩니다. 매장에서 착용 및 구매 가능합니다.','hint');host.append(notice);
 if(!cfg?.enabled||!p.checkoutEnabled||!p.stockConfirmed)return;
 let options;try{options=await getLive(p)}catch(e){notice.textContent=e.message;return}
 notice.textContent='온라인 카드 결제 · 매장 수령 (배송 문의는 고객센터)';
 const f=el('form','','checkout');const select=el('select');select.required=true;select.name='option';
 const placeholder=el('option','옵션 선택');placeholder.value='';select.append(placeholder);
 options.forEach((o,i)=>{const op=el('option',o.option_name+' · '+o.option_value);op.value=String(i);select.append(op)});
 const wrap=el('label','사이즈 / 옵션','field');wrap.append(select);f.append(wrap);
 const name=addField(f,'구매자 이름','name','text',{autocomplete:'name',maxLength:80});
 const phone=addField(f,'휴대전화','phone','tel',{autocomplete:'tel',pattern:'[0-9+ -]{8,20}'});
 const email=addField(f,'이메일','email','email',{autocomplete:'email'});
 const terms=el('label','','consent'),agree=el('input');agree.type='checkbox';agree.required=true;
 terms.append(agree,document.createTextNode(' 개인정보 및 주문·결제 조건을 확인했습니다. '),link('개인정보','/privacy.html','policy'),document.createTextNode(' · '),link('이용약관','/terms.html','policy'),document.createTextNode(' · '),link('교환·반품','/refund.html','policy'));
 const button=el('button',money.format(p.price)+'원 카드 결제','action');button.type='submit';const msg=el('p','','hint');msg.setAttribute('role','status');f.append(terms,button,msg);host.append(f);
 f.addEventListener('submit',async event=>{
  event.preventDefault();button.disabled=true;msg.textContent='주문 정보 확인 중…';let orderNo='';
  try{
   if(!window.PortOne)throw Error('결제 모듈을 불러오지 못했습니다.');
   if(sessionStorage.getItem(pendingKey))throw Error('확인 중인 주문이 있습니다. 고객센터에 문의해주세요.');
   const latest=await getLive(p),selected=options[Number(select.value)];
   if(!selected||!latest.some(o=>o.option_name===selected.option_name&&o.option_value===selected.option_value))throw Error('선택한 옵션의 재고가 변경되었습니다.');
   const o=await post('/api/orders',{product_slug:p.slug,option_name:selected.option_name,option_value:selected.option_value,qty:1,ref_code:'GRVN',influencer_name:'',buyer_name:name.value.trim(),buyer_phone:phone.value.trim(),buyer_email:email.value.trim(),page_url:location.origin+location.pathname+'?product='+p.slug});
   orderNo=o.order?.order_no||o.summary?.order_no;const amount=Number(o.order?.payment_total??o.summary?.payment_total);
   if(!orderNo||amount!==p.price)throw Error('서버 주문금액이 표시 판매가와 다릅니다. 결제를 중단했습니다.');
   sessionStorage.setItem(pendingKey,JSON.stringify({id:orderNo,slug:p.slug}));
   const resp=await window.PortOne.requestPayment({storeId:cfg.storeId,channelKey:cfg.channelKey,paymentId:orderNo,orderName:p.name,totalAmount:amount,currency:'CURRENCY_KRW',payMethod:'CARD',redirectUrl:new URL('./payment-return.html',location.href).href,customer:{fullName:name.value.trim(),phoneNumber:phone.value.trim(),email:email.value.trim()}});
   if(!resp||resp.code!==undefined){sessionStorage.removeItem(pendingKey);throw Error('결제가 취소되었거나 완료되지 않았습니다.');}
   if(resp.paymentId!==orderNo)throw Error('주문번호가 일치하지 않습니다.');
   await verify(orderNo);f.replaceChildren(el('p','서버 결제 검증 완료. 주문번호: '+orderNo),el('p','수령 일정은 고객센터에 확인해 주세요.'));
  }catch(e){msg.textContent=e.message+(orderNo?' · 주문번호: '+orderNo:'');button.disabled=false;}
 });
}
function show(p){
 listing.hidden=true;$('#intro').hidden=true;detail.hidden=false;document.title=p.name+' | GRVN 프리미엄 셀렉션';
 detail.append(link('← 프리미엄 셀렉션','./','back'));
 const layout=el('div','','detail-grid'),body=el('div');
 body.append(el('p','DE PLATFORM GRVN · '+categories[p.category],'label'),el('h1',p.name),price(p),el('p','부가세 포함 · 판매가격','hint'));
 if(p.description)body.append(el('p',p.description,'description'));
 const links=el('div','','detail-links');if(mediaPattern.test(p.detailImage))links.append(link('상품 상세페이지 바로보기 ↓','#product-lookbook'));links.append(link('로드샵 방문 · 구매 안내','#visit','shop-link'));body.append(links);
 const checkout=el('section','','buy-panel');body.append(checkout);layout.append(img(p.hero&&mediaPattern.test(p.hero)?p.hero:p.image,p.name,'cover'),body);detail.append(layout);
 paymentForm(p,checkout);
 if(mediaPattern.test(p.detailImage)){const s=el('section','','lookbook');s.id='product-lookbook';const heading=el('div','','lookbook-heading'),a=link('상세 이미지 크게 보기 ↗',p.detailImage,'detail-open');a.target='_blank';a.rel='noopener';heading.append(el('h2','상품 상세페이지'),a);const art=img(p.detailImage,p.name+' 소재, 스타일링 및 상품정보','detail-art');art.loading='eager';const full=link('',p.detailImage,'detail-image-link');full.target='_blank';full.rel='noopener';full.append(art);s.append(heading,full);art.addEventListener('error',()=>{s.append(el('p','상세 이미지를 불러오지 못했습니다. 위의 크게 보기 링크를 눌러 주세요.','hint'));});detail.append(s)}
 if(p.fabric){const specs=el('dl','','specs');for(const [k,v] of [['소재',p.fabric],['색상',p.color],['제조국',p.country]]){specs.append(el('dt',k),el('dd',v))}detail.append(specs)}
 if(mediaPattern.test(p.video)){const s=el('section','','film');s.append(el('h2','상품 숏폼'));const video=el('video','','media');video.src=p.video;video.poster=p.hero||p.image;video.controls=true;video.playsInline=true;video.preload='none';s.append(video);detail.append(s)}
}
(async()=>{try{const r=await fetch('./catalog.json?v=20261220-detail2',{cache:'no-cache'});if(!r.ok)throw Error('catalog');const ps=await r.json();if(!Array.isArray(ps)||ps.some(p=>!valid(p))||new Set(ps.map(p=>p.slug)).size!==ps.length)throw Error('invalid');const slug=new URLSearchParams(location.search).get('product');const p=ps.find(p=>p.slug===slug);if(p&&!p.existingPage)return show(p);buttons.forEach(b=>b.addEventListener('click',()=>cards(ps,b.dataset.category)));cards(ps,'all');if(slug&&!p)status.textContent='상품을 찾을 수 없습니다.'}catch{status.textContent='상품 정보를 불러오지 못했습니다. 잠시 후 다시 열어주세요.'}})();
