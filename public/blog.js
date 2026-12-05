(()=>{
 const menuButton=document.querySelector('.blog-menu-toggle');
 const navigation=document.getElementById('blog-links');
 menuButton.addEventListener('click',()=>{
  const isOpen=menuButton.getAttribute('aria-expanded')==='true';
  menuButton.setAttribute('aria-expanded',String(!isOpen));
  menuButton.setAttribute('aria-label',isOpen?'Open navigation menu':'Close navigation menu');
  menuButton.textContent=isOpen?'☰':'✕';
  navigation.classList.toggle('open',!isOpen);
 });
 navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{
  navigation.classList.remove('open');
  menuButton.setAttribute('aria-expanded','false');
  menuButton.setAttribute('aria-label','Open navigation menu');
  menuButton.textContent='☰';
 }));

 const content=document.getElementById('blogContent');
 const featured=document.getElementById('blogFeatured');
 const controls=document.getElementById('blogControls');
 const categories=document.getElementById('blogCategories');
 const results=document.getElementById('blogResults');
 const pagination=document.getElementById('blogPagination');
 const searchInput=document.getElementById('blogSearch');
 const searchForm=document.getElementById('blogSearchForm');
 const newsletter=document.querySelector('.blog-newsletter');
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const formatDate=value=>{
  if(!value)return '';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'':date.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
 };
 const safeImageUrl=value=>{
  if(!value)return '';
  try{
   const url=new URL(value,location.origin);
   if(url.protocol==='https:'&&url.hostname==='firebasestorage.googleapis.com')return url.href;
   if(url.protocol==='https:'&&url.hostname==='res.cloudinary.com'&&/^\/[a-zA-Z0-9_-]+\/image\/upload\//.test(url.pathname))return url.href;
   if(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)&&url.port==='9199')return url.href;
   if(url.origin===location.origin&&url.pathname.startsWith('/assets/')&&!url.pathname.split('/').includes('..'))return url.href;
  }catch{}
  return '';
 };
 const imageMarkup=(value,alt,className='')=>{
  const src=safeImageUrl(value);
  return src?`<img class="${className}" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">`:'';
 };
 const dateMarkup=post=>`<div class="blog-meta"><span>${escapeHtml(post.category||'Cybersecurity')}</span>${formatDate(post.published_at)?`<time datetime="${escapeHtml(post.published_at)}">${escapeHtml(formatDate(post.published_at))}</time>`:''}</div>`;
 const articleHref=post=>`/blog-post.html?slug=${encodeURIComponent(post.slug)}`;
 const renderFeatured=post=>`<article class="blog-featured"><div class="blog-featured-copy">${dateMarkup(post)}<h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.excerpt||'Read the latest perspective from Hackademic.')}</p><a class="blog-read" href="${articleHref(post)}">Read featured article →</a></div><div class="blog-featured-image">${imageMarkup(post.image_url,post.title)}</div></article>`;
 const renderCard=post=>`<article class="blog-card"><a class="blog-card-image" href="${articleHref(post)}" aria-label="Read ${escapeHtml(post.title)}">${imageMarkup(post.image_url,post.title)}</a><div class="blog-card-copy">${dateMarkup(post)}<h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.excerpt||'')}</p><a class="blog-read" href="${articleHref(post)}">Read article →</a></div></article>`;
 let posts=[];
 let selectedCategory='All';
 let currentPage=1;
 const pageSize=7;

 function matchingPosts(){
  const query=searchInput.value.trim().toLocaleLowerCase();
  return posts.filter(post=>{
   const category=post.category||'Cybersecurity';
   const matchesCategory=selectedCategory==='All'||category===selectedCategory;
   const searchable=`${post.title||''} ${post.excerpt||''} ${category}`.toLocaleLowerCase();
   return matchesCategory&&(!query||searchable.includes(query));
  });
 }

 function renderPagination(pageCount){
  pagination.innerHTML=pageCount<2?'':Array.from({length:pageCount},(_,index)=>{
   const page=index+1;
   return `<button class="blog-page-button${page===currentPage?' active':''}" type="button" data-blog-page="${page}"${page===currentPage?' aria-current="page"':''}>${page}</button>`;
  }).join('');
  pagination.querySelectorAll('[data-blog-page]').forEach(button=>button.addEventListener('click',()=>{
   currentPage=Number(button.dataset.blogPage);
   render();
   window.scrollTo({top:document.querySelector('.blog-controls').offsetTop-24,behavior:'smooth'});
  }));
 }

 function render(){
  const filtered=matchingPosts();
  const pageCount=Math.ceil(filtered.length/pageSize);
  currentPage=Math.min(currentPage,Math.max(pageCount,1));
  const pagePosts=filtered.slice((currentPage-1)*pageSize,currentPage*pageSize);
  const featuredPost=currentPage===1?pagePosts[0]:null;
  featured.innerHTML=featuredPost?renderFeatured(featuredPost):'';
  const cardPosts=featuredPost?pagePosts.slice(1):pagePosts;
  content.innerHTML=cardPosts.length?`<div class="blog-grid">${cardPosts.map(renderCard).join('')}</div>`:
   (featuredPost?'':'<section class="blog-empty"><h2>No articles found</h2><p>Try another search or category.</p></section>');
  results.textContent=`${filtered.length} ${filtered.length===1?'article':'articles'}`;
  renderPagination(pageCount);
 }

 function renderCategories(){
  const available=['All',...new Set(posts.map(post=>post.category||'Cybersecurity').filter(Boolean))];
  categories.innerHTML=available.map(category=>`<button class="blog-category${category===selectedCategory?' active':''}" type="button" data-blog-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('');
  categories.querySelectorAll('[data-blog-category]').forEach(button=>button.addEventListener('click',()=>{
   selectedCategory=button.dataset.blogCategory;
   currentPage=1;
   categories.querySelectorAll('[data-blog-category]').forEach(item=>item.classList.toggle('active',item===button));
   render();
  }));
 }

 function showError(error){
  content.innerHTML='<p class="blog-error">Blog posts could not be loaded. Please try again later.</p>';
  console.error(error);
 }

 const slug=new URLSearchParams(location.search).get('slug');
 if(slug){
  controls.hidden=true;
  featured.hidden=true;
  pagination.hidden=true;
  newsletter.hidden=true;
  fetch('/api/blog/'+encodeURIComponent(slug)).then(async response=>{
   if(!response.ok)throw new Error(response.status===404?'Blog post not found':'Could not load blog post');
   return response.json();
  }).then(({post})=>{
   const paragraphs=String(post.content||'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>`<p>${escapeHtml(line)}</p>`).join('');
   content.innerHTML=`<a class="blog-back" href="/blog.html">← All articles</a><article class="blog-article">${dateMarkup(post)}<h1>${escapeHtml(post.title)}</h1>${post.image_url?imageMarkup(post.image_url,post.title,'blog-article-image'):''}${post.excerpt?`<p><strong>${escapeHtml(post.excerpt)}</strong></p>`:''}${paragraphs}</article>`;
  }).catch(showError);
  return;
 }

 searchForm.addEventListener('submit',event=>event.preventDefault());
 searchInput.addEventListener('input',()=>{currentPage=1;render()});
 fetch('/api/blog').then(async response=>{
  if(!response.ok)throw new Error('Could not load blog posts');
  return response.json();
 }).then(({items})=>{
  if(!Array.isArray(items))throw new Error('Invalid blog response');
  posts=items;
  renderCategories();
  render();
 }).catch(showError);
})();
