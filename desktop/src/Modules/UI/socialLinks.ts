import {invoke,isTauri} from '@tauri-apps/api/core';
export const socialLinks={discord:'https://discord.gg/4P532p78KM',tiktok:'https://www.tiktok.com/@hikibi.box?_r=1&_t=ZS-9BqLTm57ol4',github:'https://github.com/Box-Hibi/Hikibi-Box#hikibi-box-para-windows-pc'};
export async function openSocial(site:keyof typeof socialLinks){if(isTauri())await invoke('open_social_link',{site});else window.open(socialLinks[site],'_blank','noopener,noreferrer');}
