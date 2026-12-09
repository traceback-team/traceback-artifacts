// 풀이 문서에서 data-python-ref가 있는 가이드 절 링크를 대화상자로 연다.
document.addEventListener('click', event => {
  const link = event.target.closest('a[data-python-ref]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey ||
      event.metaKey || event.shiftKey || event.altKey) return;
  const dialog = document.createElement('dialog');
  if (!dialog.showModal) return;
  event.preventDefault();
  const url = new URL(link.href);
  url.searchParams.set('view', 'reference');
  const frame = document.createElement('iframe');
  frame.src = url.href;
  frame.title = link.textContent + ' 설명과 예제';
  frame.style.cssText = 'display:block;width:100%;height:min(65vh,30rem);border:0';
  dialog.setAttribute('aria-label', frame.title);
  dialog.style.cssText = 'width:min(40rem,85vw);border:1px solid #87998c;border-radius:12px;padding:12px';
  const close = document.createElement('button');
  close.textContent = '닫기';
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.append(close, frame);
  document.body.append(dialog);
  dialog.showModal();
});
