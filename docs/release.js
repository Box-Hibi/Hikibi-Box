// Public metadata only: never embed credentials or guess an asset URL.
(async()=>{
 const repo='Box-Hibi/Hikibi-Box', root=`https://github.com/${repo}`;
 const links=[...document.querySelectorAll('[data-dl]')], status=document.getElementById('release-info'), notes=document.getElementById('release-notes');
 document.querySelectorAll('[data-repo]').forEach(a=>{a.href=root;a.target='_blank';a.rel='noopener noreferrer'});
 links.forEach(a=>{a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.addEventListener('click',e=>{if(a.getAttribute('aria-disabled')==='true')e.preventDefault()})});
 try{
  const response=await fetch(`https://api.github.com/repos/${repo}/releases/latest`,{credentials:'omit',signal:AbortSignal.timeout(8000),headers:{Accept:'application/vnd.github+json'}});
  if(!response.ok)throw Error('GitHub unavailable');
  const release=await response.json();
  if(release.draft||release.prerelease||typeof release.tag_name!=='string')throw Error('Invalid release');
  status.textContent=`Última versión: ${release.tag_name}`;
  notes.textContent=typeof release.body==='string'&&release.body.trim()?release.body:'Esta publicación no incluye notas.';
  const asset=release.assets?.find(a=>/(?:x64|PC).*setup\.exe$/i.test(a.name)&&a.state==='uploaded');
  if(!asset){status.textContent+=' · Instalador Windows aún no disponible.';return}
  const url=new URL(asset.browser_download_url);
  if(url.origin!=='https://github.com'||!url.pathname.startsWith(`/${repo}/releases/download/`)||url.username||url.password)throw Error('Invalid asset URL');
  links.forEach(a=>{a.href=url.href;a.removeAttribute('aria-disabled')});
 }catch{
  status.textContent='No se pudo verificar una descarga pública. Inténtalo más tarde o consulta el repositorio.';
  notes.textContent='Las novedades se mostrarán cuando GitHub Releases esté disponible.';
 }
})();
