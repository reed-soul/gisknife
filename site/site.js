const views = document.querySelector('[data-views]')
const panels = document.querySelectorAll('[data-panel]')
const filename = document.querySelector('#figure-file')

function selectView(selected) {
  for (const button of views.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === selected))
  }
  for (const panel of panels) {
    panel.hidden = panel.dataset.panel !== selected.dataset.view
  }
  filename.textContent = selected.dataset.file
}

if (views) {
  selectView(views.querySelector('[aria-pressed="true"]'))
  views.hidden = false
  views.addEventListener('click', event => {
    const selected = event.target.closest('button[data-view]')
    if (selected) selectView(selected)
  })
}

const points = document.querySelectorAll('[data-point]')
const pointLabel = document.querySelector('[data-point-label]')
const pointCoordinates = document.querySelector('[data-point-coordinates]')
for (const point of points) {
  point.disabled = false
  point.addEventListener('click', () => {
    for (const marker of points) {
      marker.setAttribute('aria-pressed', String(marker === point))
    }
    pointLabel.textContent = point.textContent
    pointCoordinates.textContent = point.dataset.coordinates
  })
}

const status = document.querySelector('[data-copy-status]')
for (const block of document.querySelectorAll('[data-copy-block]')) {
  const button = block.querySelector('[data-copy]')
  const label = button.querySelector('span:last-child')
  const command = block.querySelector('code')
  const defaultLabel = label.textContent
  let reset
  button.hidden = false
  button.addEventListener('click', async () => {
    clearTimeout(reset)
    try {
      await navigator.clipboard.writeText(command.textContent)
      label.textContent = document.body.dataset.copied
      status.textContent = label.textContent
      reset = setTimeout(() => {
        label.textContent = defaultLabel
        status.textContent = ''
      }, 1800)
    } catch {
      const range = document.createRange()
      range.selectNodeContents(command)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = document.body.dataset.copyError
    }
  })
}
