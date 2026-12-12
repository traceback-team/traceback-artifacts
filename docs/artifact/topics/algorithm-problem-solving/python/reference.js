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
  dialog.className = 'python-dialog';
  dialog.setAttribute('aria-labelledby', 'python-dialog-title');

  const header = document.createElement('div');
  header.className = 'python-dialog-header';
  const title = document.createElement('h2');
  title.id = 'python-dialog-title';
  title.className = 'python-dialog-title';
  title.textContent = link.textContent.trim();
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'python-dialog-close';
  close.textContent = '닫기';
  close.onclick = () => dialog.close();
  header.append(title, close);

  const frame = document.createElement('iframe');
  frame.className = 'python-dialog-frame';
  frame.title = title.textContent + ' 설명과 예제';
  frame.src = url.href;
  let sizeObserver;
  frame.addEventListener('load', () => {
    const content = frame.contentDocument?.querySelector('main');
    if (!content) return;
    sizeObserver = new ResizeObserver(() => {
      frame.style.setProperty('--reference-height', Math.ceil(content.getBoundingClientRect().height) + 'px');
    });
    sizeObserver.observe(content);
  }, {once: true});
  dialog.addEventListener('close', () => {
    sizeObserver?.disconnect();
    dialog.remove();
    link.focus({preventScroll: true});
  }, {once: true});
  dialog.append(header, frame);
  document.body.append(dialog);
  dialog.showModal();
});
