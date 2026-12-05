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

 const card=document.querySelector('.article-card');
 const status=document.getElementById('articleStatus');
 const title=document.getElementById('articleTitle');
 const excerpt=document.getElementById('articleExcerpt');
 const category=document.getElementById('articleCategory');
 const date=document.getElementById('articleDate');
 const cover=document.getElementById('articleCover');
 const image=document.getElementById('articleImage');
 const body=document.getElementById('articleBody');
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const formatDate=value=>{
  if(!value)return '';
  const parsed=new Date(value);
  return Number.isNaN(parsed.getTime())?'':parsed.toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
 };
 const safeImageUrl=value=>{
  if(!value)return '';
  try{
   const url=new URL(value,location.origin);
   if(url.protocol==='https:'&&url.hostname==='firebasestorage.googleapis.com')return url.href;
   if(url.protocol==='https:'&&url.hostname==='res.cloudinary.com'&&/^\/[a-zA-Z0-9_-]+\/image\/upload\//.test(url.pathname))return url.href;
   if(url.origin===location.origin&&url.pathname.startsWith('/assets/')&&!url.pathname.split('/').includes('..'))return url.href;
  }catch{}
  return '';
 };
 const slug=new URLSearchParams(location.search).get('slug');

 function showError(message){
  card.setAttribute('aria-busy','false');
  title.textContent='Article unavailable';
  document.title='Article unavailable | Hackademic Insights';
  status.classList.add('article-error');
  status.innerHTML=`<h1>We couldn't load this article</h1><p>${escapeHtml(message)}</p><a href="/blog.html">← Back to all articles</a>`;
 }

 async function loadArticle(){
  if(!slug||!/^[a-z0-9-]+$/.test(slug)){
   showError('The article link is missing or invalid.');
   return;
  }
  card.setAttribute('aria-busy','true');
  status.hidden=false;
  status.classList.remove('article-error');
  status.textContent='Loading article…';
  body.replaceChildren();
  cover.hidden=true;
  try{
   const response=await fetch(`/api/blog/${encodeURIComponent(slug)}`);
   if(!response.ok)throw new Error(response.status===404?'This article may have been unpublished or moved.':'Please try again in a moment.');
   const {post}=await response.json();
   if(!post||typeof post.title!=='string')throw new Error('The article response was incomplete.');

   document.title=`${post.title} | Hackademic Insights`;
   const description=post.excerpt||`Read ${post.title} on Hackademic Insights.`;
   document.querySelector('meta[name="description"]').content=description;
   document.querySelector('meta[property="og:title"]').content=post.title;
   document.querySelector('meta[property="og:description"]').content=description;
   const canonical=new URL('/blog-post.html',location.origin);
   canonical.searchParams.set('slug',post.slug);
   document.querySelector('link[rel="canonical"]').href=canonical.href;
   document.querySelector('meta[property="og:url"]').content=canonical.href;
   title.textContent=post.title;
   category.textContent=post.category||'Cybersecurity';
   const publishedDate=formatDate(post.published_at);
   date.textContent=publishedDate;
   if(publishedDate)date.dateTime=post.published_at;
   excerpt.textContent=post.excerpt||'';
   excerpt.hidden=!post.excerpt;
   const imageUrl=safeImageUrl(post.image_url);
   if(imageUrl){
    image.src=imageUrl;
    image.alt=post.title;
    document.querySelector('meta[property="og:image"]').content=imageUrl;
    cover.hidden=false;
   }
   const paragraphs=String(post.content||'').trim().split(/\r?\n\s*\r?\n/).filter(paragraph=>paragraph.trim());
   body.innerHTML=paragraphs.map(paragraph=>`<p>${paragraph.split(/\r?\n/).map(escapeHtml).join('<br>')}</p>`).join('');
   status.hidden=true;
   card.setAttribute('aria-busy','false');
  }catch(error){
   console.error(error);
   showError(error.message||'Please try again in a moment.');
  }
 }

 loadArticle();
})();
