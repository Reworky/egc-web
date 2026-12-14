import Script from 'next/script';

/** Яндекс Метрика: включается, когда в окружении задан NEXT_PUBLIC_YM_ID (номер счётчика). Без номера ничего не грузит. */
export default function YandexMetrika() {
  const id = process.env.NEXT_PUBLIC_YM_ID;
  if (!id || !/^\d+$/.test(id)) return null;
  return (
    <Script id="yandex-metrika" strategy="afterInteractive">{`
      (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
      m[i].l=1*new Date();
      for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
      k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
      (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");
      ym(${id}, "init", {clickmap:true, trackLinks:true, accurateTrackBounce:true});
    `}</Script>
  );
}
