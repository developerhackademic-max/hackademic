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

 const article=document.getElementById('article');
 const status=document.getElementById('articleStatus');
 const title=document.getElementById('articleTitle');
 const category=document.getElementById('articleCategory');
 const crumb=document.getElementById('articleCrumb');
 const date=document.getElementById('articleDate');
 const readingTime=document.getElementById('readingTime');
 const cover=document.getElementById('articleCover');
 const image=document.getElementById('articleImage');
 const body=document.getElementById('articleBody');
 const tocBox=document.getElementById('tocBox');
 const toc=document.getElementById('articleToc');
 const share=document.getElementById('articleShare');
 const shareStatus=document.getElementById('shareStatus');
 const author=document.getElementById('articleAuthor');
 const relatedSection=document.getElementById('relatedSection');
 const relatedArticles=document.getElementById('relatedArticles');
 const relatedError=document.getElementById('relatedError');
 const progress=document.getElementById('progress');
 let pageEffectsInitialized=false;
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
 const formatInline=value=>escapeHtml(value)
  .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>')
  .replace(/\*(.+?)\*/g,'<em>$1</em>')
  .replace(/`([^`]+)`/g,'<code>$1</code>');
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

 function renderArticleContent(value){
  const lines=String(value||'').replace(/\r\n?/g,'\n').split('\n');
  const blocks=[];
  const usedIds=new Set();
  let paragraph=[];
  let listItems=[];
  let listType='';
  const flushParagraph=()=>{
   if(paragraph.length)blocks.push(`<p>${paragraph.map(formatInline).join('<br>')}</p>`);
   paragraph=[];
  };
  const flushList=()=>{
   if(listItems.length)blocks.push(`<${listType}>${listItems.map(item=>`<li>${formatInline(item)}</li>`).join('')}</${listType}>`);
   listItems=[];
   listType='';
  };
  const addHeading=(text,level)=>{
   flushParagraph();
   flushList();
   const base=text.toLocaleLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'section';
   let id=base;
   let suffix=2;
   while(usedIds.has(id))id=`${base}-${suffix++}`;
   usedIds.add(id);
   const tag=`h${Math.min(level+1,4)}`;
   blocks.push(`<${tag} id="${id}">${formatInline(text)}</${tag}>`);
  };

  lines.forEach((source,index)=>{
   const line=source.trim();
   if(!line){
    flushParagraph();
    flushList();
    return;
   }
   const markdownHeading=line.match(/^(#{1,3})\s+(.+?)\s*#*$/);
   if(markdownHeading){
    addHeading(markdownHeading[2],markdownHeading[1].length);
    return;
   }
   const isStandaloneHeading=line.length<=90
    &&!/[.!?]$/.test(line)
    &&!/^([-*•]|\d+[.)])\s/.test(line)
    &&(index===0||!lines[index-1].trim())
    &&(index===lines.length-1||!lines[index+1].trim());
   if(isStandaloneHeading){
    addHeading(line,1);
    return;
   }
   const quote=line.match(/^>\s?(.*)$/);
   if(quote){
    flushParagraph();
    flushList();
    blocks.push(`<blockquote>${formatInline(quote[1])}</blockquote>`);
    return;
   }
   const item=line.match(/^[-*•]\s+(.*)$/);
   const numbered=line.match(/^\d+[.)]\s+(.*)$/);
   if(item||numbered){
    flushParagraph();
    const nextType=numbered?'ol':'ul';
    if(listType&&listType!==nextType)flushList();
    listType=nextType;
    listItems.push((item||numbered)[1]);
    return;
   }
   flushList();
   paragraph.push(line);
  });
  flushParagraph();
  flushList();
  return blocks.join('');
 }

 function buildTableOfContents(){
  const headings=[...body.querySelectorAll('h2,h3')];
  toc.replaceChildren(...headings.map(heading=>{
   const item=document.createElement('li');
   const link=document.createElement('a');
   link.href=`#${heading.id}`;
   link.textContent=heading.textContent;
   if(heading.tagName==='H3')link.classList.add('toc-subheading');
   item.append(link);
   return item;
  }));
  tocBox.hidden=headings.length===0;
  if(!('IntersectionObserver'in window)||!headings.length)return;
  const links=[...toc.querySelectorAll('a')];
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{
    if(entry.isIntersecting)links.forEach(link=>link.classList.toggle('active',link.hash===`#${entry.target.id}`));
   });
  },{rootMargin:'-20% 0px -70% 0px'});
  headings.forEach(heading=>observer.observe(heading));
 }

 function initializePageEffects(){
  if('IntersectionObserver'in window){
   const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){
     entry.target.classList.add('in');
     revealObserver.unobserve(entry.target);
    }
   }),{threshold:.12});
   document.querySelectorAll('.reveal:not(.in)').forEach((element,index)=>{
    element.style.setProperty('--d',`${index%3*.08}s`);
    revealObserver.observe(element);
   });
  }else{
   document.querySelectorAll('.reveal').forEach(element=>element.classList.add('in'));
  }
  const updateProgress=()=>{
   const articleTop=window.scrollY+article.getBoundingClientRect().top;
   const total=Math.max(article.offsetHeight-window.innerHeight*.6,1);
   const percent=Math.min(Math.max((window.scrollY-articleTop)/total,0),1);
   progress.style.width=`${percent*100}%`;
  };
  if(!pageEffectsInitialized){
   window.addEventListener('scroll',updateProgress,{passive:true});
   window.addEventListener('resize',updateProgress);
   pageEffectsInitialized=true;
  }
  updateProgress();
 }

 function setupShareLinks(){
  const url=encodeURIComponent(location.href);
  const encodedTitle=encodeURIComponent(document.title);
  document.getElementById('shareWhatsApp').href=`https://wa.me/?text=${encodedTitle}%20${url}`;
  document.getElementById('shareLinkedIn').href=`https://www.linkedin.com/sharing/share-offsite/?url=${url}`;
  document.getElementById('shareX').href=`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${url}`;
  document.getElementById('shareFacebook').href=`https://www.facebook.com/sharer/sharer.php?u=${url}`;
  document.getElementById('copyArticleLink').addEventListener('click',async()=>{
   try{
    await navigator.clipboard.writeText(location.href);
    shareStatus.textContent='Link copied!';
   }catch(error){
    console.error(error);
    shareStatus.textContent='Copy the link from your address bar.';
   }
   window.setTimeout(()=>{shareStatus.textContent=''},2200);
  });
  share.hidden=false;
 }

 async function loadRelatedArticles(currentSlug){
  try{
   const response=await fetch('/api/blog');
   if(!response.ok)throw new Error('Could not load related articles');
   const {items}=await response.json();
   if(!Array.isArray(items))throw new Error('Invalid related articles response');
   const related=items.filter(post=>post.slug!==currentSlug).slice(0,3);
   if(!related.length)return;
   relatedArticles.innerHTML=related.map(post=>{
    const imageUrl=safeImageUrl(post.image_url);
    return `<a class="related-card reveal" href="/blog-post.html?slug=${encodeURIComponent(post.slug)}"><div class="related-thumb">${imageUrl?`<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(post.title)}" loading="lazy">`:''}</div><div class="related-copy"><small>${escapeHtml(post.category||'Cybersecurity')}</small><h3>${escapeHtml(post.title)}</h3><time>${escapeHtml(formatDate(post.published_at))}</time></div></a>`;
   }).join('');
   relatedSection.hidden=false;
   initializePageEffects();
  }catch(error){
   console.error(error);
   relatedSection.hidden=false;
   relatedError.hidden=false;
  }
 }

 function showError(message){
  article.setAttribute('aria-busy','false');
  title.textContent='Article unavailable';
  document.title='Article unavailable | Hackademic Insights';
  status.classList.add('article-error');
  status.innerHTML=`<h2>We couldn't load this article</h2><p>${escapeHtml(message)}</p><a href="/blog.html">← Back to all articles</a>`;
  cover.hidden=true;
  share.hidden=true;
  author.hidden=true;
 }

 async function loadArticle(){
  if(!slug||!/^[a-z0-9-]+$/.test(slug)){
   showError('The article link is missing or invalid.');
   return;
  }
  article.setAttribute('aria-busy','true');
  status.hidden=false;
  status.classList.remove('article-error');
  status.textContent='Loading article…';
  body.replaceChildren();
  cover.hidden=true;
  try{
   const response=await fetch(`/api/blog/${encodeURIComponent(slug)}`);
   if(!response.ok)throw new Error(response.status===404?'This article may have been unpublished or moved.':'Please try again in a moment.');
   const {post}=await response.json();
   if(!post||typeof post.title!=='string'||typeof post.content!=='string'||!post.content.trim())throw new Error('The article response was incomplete.');

   document.title=`${post.title} | Hackademic Insights`;
   const description=post.excerpt||`Read ${post.title} on Hackademic Insights.`;
   document.querySelector('meta[name="description"]').content=description;
   document.querySelector('meta[property="og:title"]').content=post.title;
   document.querySelector('meta[property="og:description"]').content=description;
   const canonical=new URL('/blog-post.html',location.origin);
   canonical.searchParams.set('slug',post.slug);
   document.querySelector('link[rel="canonical"]').href=canonical.href;
   document.querySelector('meta[property="og:url"]').content=canonical.href;
   document.getElementById('articleJsonLd').textContent=JSON.stringify({
    '@context':'https://schema.org',
    '@type':'BlogPosting',
    headline:post.title,
    datePublished:post.published_at,
    author:{'@type':'Organization',name:'Hackademic Team'},
    publisher:{'@type':'Organization',name:'Hackademic Private Limited'},
    image:safeImageUrl(post.image_url)||undefined,
    mainEntityOfPage:canonical.href
   });
   title.textContent=post.title;
   category.textContent=post.category||'Cybersecurity';
   crumb.textContent=post.category||'Article';
   const publishedDate=formatDate(post.published_at);
   date.textContent=publishedDate;
   date.dateTime=post.published_at||'';
   date.hidden=!publishedDate;
   const imageUrl=safeImageUrl(post.image_url);
   if(imageUrl){
    image.src=imageUrl;
    image.alt=post.title;
    document.querySelector('meta[property="og:image"]').content=imageUrl;
    cover.hidden=false;
   }
   body.innerHTML=`${post.excerpt?`<p class="lead">${formatInline(post.excerpt)}</p>`:''}${renderArticleContent(post.content)}`;
   const words=post.content.trim().split(/\s+/).length;
   readingTime.textContent=`${Math.max(1,Math.ceil(words/200))} min read`;
   buildTableOfContents();
   setupShareLinks();
   author.hidden=false;
   status.hidden=true;
   article.setAttribute('aria-busy','false');
   initializePageEffects();
   loadRelatedArticles(post.slug);
  }catch(error){
   console.error(error);
   showError(error.message||'Please try again in a moment.');
  }
 }

 loadArticle();
})();
