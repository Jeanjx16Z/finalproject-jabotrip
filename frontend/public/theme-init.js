// Terapkan tema tersimpan sebelum React dimuat supaya tidak berkedip saat halaman dibuka.
;(function () {
  try {
    var saved = localStorage.getItem('jabotrip-theme')
    var dark =
      saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    if (dark) document.documentElement.classList.add('dark')
  } catch {
    /* localStorage bisa diblokir; abaikan dan pakai tema terang */
  }
})()
