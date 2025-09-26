import React from "react";

export default function RootHead() {
	return <>
			<link rel="apple-touch-icon" href="/logo192.png" />
			<link rel="manifest" href="/manifest.json" />
			<link
				rel="shortcut icon"
				type="image/x-icon"
				href={process.env.NEXT_PUBLIC_BASE_PATH || '' + '/favicon.ico'}
			/>

		  <title>Horizon UI PRO NextJS</title>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="theme-color" content="#000000" />
		{/* Early runtime guard for stale Next.js chunks */}
		<script dangerouslySetInnerHTML={{ __html: `
		(function(){
		  if (typeof window==='undefined') return;
		  function hardReload(){
		    try{var u=new URL(window.location.href);u.searchParams.set('_',Date.now().toString());window.location.replace(u.toString());}
		    catch(e){window.location.reload();}
		  }
		  window.addEventListener('error',function(ev){
		    var m=(ev&&ev.message)||'';
		    if(m.indexOf('Loading chunk')!==-1||m.indexOf('ChunkLoadError')!==-1){hardReload();}
		  },true);
		  window.addEventListener('unhandledrejection',function(ev){
		    try{var r=ev&&ev.reason;var m=(r&&r.message)||String(r)||'';if(m.indexOf('Loading chunk')!==-1||m.indexOf('ChunkLoadError')!==-1){hardReload();}}
		    catch(e){}
		  });
		})();
		` }} />
	</>
}