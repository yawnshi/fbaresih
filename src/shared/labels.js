(function (root) {
  'use strict';

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFKC')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function uniqueNormalized(list) {
    const out = [];
    const seen = new Set();
    for (const item of list || []) {
      const n = normalizeText(item);
      if (n && !seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
    return out;
  }

  const DICTIONARIES = {
    en: {
      postMenuButtons: [
        'actions for this post',
        'actions for this story',
        'action options',
        'more options',
        'more actions',
        'post options',
        'post actions',
        'story options',
        'options for this post',
      ],
      activityLogMenuButtons: [
        'action options',
        'more options',
        'actions for this post',
      ],
      postLikeButtons: [
        'like',
        'remove like',
      ],
      postMenuExclusions: [
        'comment',
        'comments',
        'comment by',
        'reply',
        'reply by',
        'edit or delete',
        'hide or report',
        'add to story',
        'create story',
        'your story',
        'story settings',
        'reel',
        'chat',
        'messenger',
        'notification',
        'account',
        'profile settings',
        'audio',
        'video settings',
        'like',
        'share',
        'send',
        'close',
        'dismiss',
      ],
      commentElementIndicators: [
        'comment by',
        'reply by',
        'comment from',
        'reply from',
        'write a comment',
        'write a reply',
      ],
      commentActivityIndicators: [
        'commented on',
        'replied to',
        'your comment',
        'comments and reactions',
        'comment on',
      ],
      commentMenuIndicators: [
        'hide comment',
        'delete comment',
        'report comment',
        'pin comment',
        'unpin comment',
        'edit comment',
        'reply to comment',
        'delete reply',
      ],
      commentDialogIndicators: [
        'delete comment',
        'delete this comment',
        'remove comment',
        'remove this comment',
        'hide comment',
        'delete reply',
        'delete this reply',
        'your comment will be',
      ],
      bareEditLabels: [
        'edit',
      ],
      postOnlyMenuIndicators: [
        'move to trash',
        'move to your trash',
        'move to recycle bin',
        'move to bin',
        'trash',
        'recycle bin',
        'move to archive',
        'archive',
        'hide from profile',
        'hide from your profile',
        'hide from timeline',
        'remove from profile',
        'remove from timeline',
        'remove tag',
        'remove tags',
        'edit post',
        'save post',
        'pin post',
        'delete post',
        'delete posts',
        'delete life event',
        'delete status',
        'remove post',
        'send to trash',
        'edit audience',
        'edit privacy',
        'edit date',
        'change date',
        'view edit history',
        'copy link',
        'who can comment',
        'turn off commenting',
        'hide like count',
        'turn off notifications for this post',
        'turn on notifications for this post',
        'embed',
      ],
      actions: {
        trash: [
          'move to trash',
          'move to your trash',
          'move to recycle bin',
          'move to bin',
          'send to trash',
          'trash',
          'recycle bin',
        ],
        delete: [
          'delete post',
          'delete posts',
          'delete status',
          'delete update',
          'delete photo',
          'delete video',
          'delete reel',
          'delete life event',
          'delete album',
          'delete memory',
          'remove post',
          'remove photo',
          'remove video',
          'delete',
        ],
        hide: [
          'hide from profile',
          'hide from your profile',
          'hide from timeline',
          'remove from profile',
          'remove from your profile',
          'remove from timeline',
          'hide post',
          'hide posts',
        ],
        untag: [
          'remove tag',
          'remove tags',
          'remove tag from post',
          'remove tag from photo',
        ],
        archive: [
          'move to archive',
          'archive',
        ],
      },
      deleteExclusions: [
        'delete comment',
        'delete history',
        'delete search',
        'delete message',
        'delete chat',
        'delete tag',
      ],
      hideExclusions: [
        'hide all from',
        'hide ad',
        'hide comment',
        'hide story',
      ],
      confirmButtons: [
        'move to trash',
        'move to your trash',
        'move to recycle bin',
        'move to bin',
        'move to archive',
        'move',
        'trash',
        'recycle bin',
        'delete post',
        'delete posts',
        'delete life event',
        'delete',
        'remove post',
        'remove tag',
        'remove tags',
        'remove',
        'hide post',
        'hide posts',
        'hide',
        'archive',
        'confirm',
        'continue',
        'done',
        'yes',
        'ok',
      ],
      cancelButtons: [
        'cancel',
        'close',
        'back',
        'no',
        'keep',
        'not now',
        'learn more',
        'dismiss',
        'undo',
      ],
      selectAllLabels: [
        'select all',
        'all',
      ],
      nextButtons: [
        'next',
      ],
      managePostsButtons: [
        'manage posts',
      ],
      ownProfileIndicators: [
        'edit profile',
        'add to story',
        'manage posts',
        'professional dashboard',
      ],
      pinnedIndicators: [
        'pinned post',
        'pinned',
      ],
      rateLimitPhrases: [
        'temporarily blocked',
        'try again later',
        "you can't use this feature right now",
        'something went wrong',
        'action blocked',
        'slow down',
        'we restrict certain activity',
        'limit how often',
      ],
    },
    id: {
      postMenuButtons: [
        'tindakan untuk postingan ini',
        'tindakan untuk cerita ini',
        'opsi tindakan',
        'opsi lainnya',
        'tindakan lainnya',
        'opsi postingan',
        'tindakan postingan',
        'opsi cerita',
        'opsi untuk postingan ini',
      ],
      activityLogMenuButtons: [
        'opsi tindakan',
        'opsi lainnya',
        'tindakan untuk postingan ini',
      ],
      postLikeButtons: [
        'suka',
        'hapus suka',
      ],
      postMenuExclusions: [
        'komentar',
        'komentar oleh',
        'balas',
        'balasan oleh',
        'edit atau hapus',
        'sembunyikan atau laporkan',
        'tambahkan ke cerita',
        'buat cerita',
        'cerita anda',
        'pengaturan cerita',
        'reel',
        'obrolan',
        'messenger',
        'notifikasi',
        'akun',
        'pengaturan profil',
        'audio',
        'pengaturan video',
        'suka',
        'bagikan',
        'kirim',
        'tutup',
        'abaikan',
      ],
      commentElementIndicators: [
        'komentar oleh',
        'balasan oleh',
        'komentar dari',
        'balasan dari',
        'tulis komentar',
        'tulis balasan',
      ],
      commentActivityIndicators: [
        'mengomentari',
        'membalas',
        'komentar anda',
        'komentar dan tanggapan',
        'berkomentar pada',
      ],
      commentMenuIndicators: [
        'sembunyikan komentar',
        'hapus komentar',
        'laporkan komentar',
        'sematkan komentar',
        'lepas sematan komentar',
        'edit komentar',
        'balas komentar',
        'hapus balasan',
      ],
      commentDialogIndicators: [
        'hapus komentar',
        'hapus komentar ini',
        'sembunyikan komentar',
        'hapus balasan',
        'hapus balasan ini',
        'komentar anda akan',
      ],
      bareEditLabels: [
        'edit',
        'sunting',
      ],
      postOnlyMenuIndicators: [
        'pindahkan ke sampah',
        'pindahkan ke sampah anda',
        'pindahkan ke keranjang sampah',
        'buang ke sampah',
        'sampah',
        'pindahkan ke arsip',
        'arsipkan',
        'arsip',
        'sembunyikan dari profil',
        'sembunyikan dari profil anda',
        'sembunyikan dari linimasa',
        'hapus dari profil',
        'hapus dari linimasa',
        'hapus tanda',
        'hapus tag',
        'edit postingan',
        'simpan postingan',
        'sematkan postingan',
        'hapus postingan',
        'hapus peristiwa penting',
        'hapus status',
        'buang ke tempat sampah',
        'edit pemirsa',
        'edit privasi',
        'edit tanggal',
        'ubah tanggal',
        'lihat riwayat edit',
        'salin tautan',
        'siapa yang bisa mengomentari',
        'nonaktifkan komentar',
        'sembunyikan jumlah suka',
        'nonaktifkan notifikasi untuk postingan ini',
        'aktifkan notifikasi untuk postingan ini',
        'sematkan',
      ],
      actions: {
        trash: [
          'pindahkan ke sampah',
          'pindahkan ke sampah anda',
          'pindahkan ke keranjang sampah',
          'buang ke tempat sampah',
          'buang ke sampah',
          'sampah',
        ],
        delete: [
          'hapus postingan',
          'hapus status',
          'hapus pembaruan',
          'hapus foto',
          'hapus video',
          'hapus reel',
          'hapus peristiwa penting',
          'hapus album',
          'hapus kenangan',
          'hapus',
        ],
        hide: [
          'sembunyikan dari profil',
          'sembunyikan dari profil anda',
          'sembunyikan dari linimasa',
          'hapus dari profil',
          'hapus dari profil anda',
          'hapus dari linimasa',
          'sembunyikan postingan',
        ],
        untag: [
          'hapus tanda',
          'hapus tag',
          'hapus tanda dari postingan',
          'hapus tanda dari foto',
        ],
        archive: [
          'pindahkan ke arsip',
          'arsipkan',
          'arsip',
        ],
      },
      deleteExclusions: [
        'hapus komentar',
        'hapus riwayat',
        'hapus pencarian',
        'hapus pesan',
        'hapus obrolan',
        'hapus tanda',
        'hapus tag',
      ],
      hideExclusions: [
        'sembunyikan semua dari',
        'sembunyikan iklan',
        'sembunyikan komentar',
        'sembunyikan cerita',
      ],
      confirmButtons: [
        'pindahkan ke sampah',
        'pindahkan ke sampah anda',
        'pindahkan ke keranjang sampah',
        'pindahkan ke arsip',
        'pindahkan',
        'sampah',
        'hapus postingan',
        'hapus peristiwa penting',
        'hapus tanda',
        'hapus tag',
        'hapus',
        'sembunyikan postingan',
        'sembunyikan',
        'arsipkan',
        'konfirmasi',
        'lanjutkan',
        'selesai',
        'ya',
        'oke',
      ],
      cancelButtons: [
        'batal',
        'tutup',
        'kembali',
        'tidak',
        'simpan',
        'jangan sekarang',
        'pelajari selengkapnya',
        'abaikan',
        'urungkan',
      ],
      selectAllLabels: [
        'pilih semua',
        'semua',
      ],
      nextButtons: [
        'berikutnya',
        'lanjut',
      ],
      managePostsButtons: [
        'kelola postingan',
      ],
      ownProfileIndicators: [
        'edit profil',
        'tambahkan ke cerita',
        'kelola postingan',
        'dasbor profesional',
      ],
      pinnedIndicators: [
        'postingan disematkan',
        'disematkan',
      ],
      rateLimitPhrases: [
        'diblokir sementara',
        'coba lagi nanti',
        'tidak dapat menggunakan fitur ini sekarang',
        'terjadi kesalahan',
        'tindakan diblokir',
        'kami membatasi aktivitas tertentu',
      ],
    },
  };

  function getLabels(language = 'auto', customLabels = {}) {
    const lang = language === 'en' || language === 'id' ? language : 'auto';
    const packs = lang === 'auto' ? [DICTIONARIES.en, DICTIONARIES.id] : [DICTIONARIES[lang]];
    const custom = customLabels && typeof customLabels === 'object' ? customLabels : {};

    const mergeList = (key, extra = []) => {
      const combined = [];
      for (const p of packs) {
        if (Array.isArray(p[key])) combined.push(...p[key]);
      }
      if (Array.isArray(extra)) combined.push(...extra);
      return uniqueNormalized(combined);
    };

    const mergeAction = (cat) => {
      const combined = [];
      for (const p of packs) {
        if (p.actions && Array.isArray(p.actions[cat])) combined.push(...p.actions[cat]);
      }
      if (Array.isArray(custom[cat])) combined.push(...custom[cat]);
      return uniqueNormalized(combined);
    };

    return {
      language: lang,
      postMenuButtons: mergeList('postMenuButtons'),
      activityLogMenuButtons: mergeList('activityLogMenuButtons'),
      postLikeButtons: mergeList('postLikeButtons'),
      postMenuExclusions: mergeList('postMenuExclusions'),
      commentElementIndicators: mergeList('commentElementIndicators'),
      commentActivityIndicators: mergeList('commentActivityIndicators'),
      commentMenuIndicators: mergeList('commentMenuIndicators'),
      commentDialogIndicators: mergeList('commentDialogIndicators'),
      bareEditLabels: mergeList('bareEditLabels'),
      postOnlyMenuIndicators: mergeList('postOnlyMenuIndicators'),
      actions: {
        trash: mergeAction('trash'),
        delete: mergeAction('delete'),
        hide: mergeAction('hide'),
        untag: mergeAction('untag'),
        archive: mergeAction('archive'),
      },
      deleteExclusions: mergeList('deleteExclusions'),
      hideExclusions: mergeList('hideExclusions'),
      confirmButtons: mergeList('confirmButtons', custom.confirm),
      cancelButtons: mergeList('cancelButtons'),
      selectAllLabels: mergeList('selectAllLabels'),
      nextButtons: mergeList('nextButtons'),
      managePostsButtons: mergeList('managePostsButtons'),
      ownProfileIndicators: mergeList('ownProfileIndicators'),
      pinnedIndicators: mergeList('pinnedIndicators'),
      rateLimitPhrases: mergeList('rateLimitPhrases'),
    };
  }

  const api = {
    DICTIONARIES,
    normalizeText,
    uniqueNormalized,
    getLabels,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.labels = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
