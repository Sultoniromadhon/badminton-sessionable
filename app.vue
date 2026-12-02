<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'

type TierName = string

interface Player {
  _id?: string
  name: string
  isPaid: boolean
}

interface Group {
  tier: TierName
  shuttlecocks: number
  players: Player[]
}

interface Session {
  _id?: string
  date: string
  courtPrice: number
  shuttlecockPrice: number
  bankInfo: string
  groups: Group[]
}

const getDefaultMasterGroups = (): Group[] => [
  { tier: 'Main Keras', shuttlecocks: 0, players: [] },
  { tier: 'Main Sedang', shuttlecocks: 0, players: [] },
  { tier: 'Perempuan', shuttlecocks: 0, players: [] },
]

const UNLOCKED_SESSION_KEY = 'badminapp_unlocked'

const isUnlocked = ref(false)
const lockPasswordInput = ref('')
const lockError = ref('')
const newMasterPassword = ref('')
const passwordSavedMsg = ref('')

const hashPassword = async (text: string): Promise<string> => {
  const data = new TextEncoder().encode(text)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

const unlockApp = async () => {
  try {
    const inputHash = await hashPassword(lockPasswordInput.value)
    const res = await $fetch<{ ok: boolean }>('/api/settings/password', {
      method: 'POST',
      body: { passwordHash: inputHash },
    })
    if (res?.ok) {
      isUnlocked.value = true
      lockError.value = ''
      lockPasswordInput.value = ''
      if (import.meta.client) {
        sessionStorage.setItem(UNLOCKED_SESSION_KEY, '1')
      }
    } else {
      lockError.value = 'Password salah. Coba lagi.'
    }
  } catch {
    lockError.value = 'Gagal memverifikasi password.'
  }
}

const lockApp = () => {
  isUnlocked.value = false
  if (import.meta.client) {
    sessionStorage.removeItem(UNLOCKED_SESSION_KEY)
  }
}

const updateMasterPassword = async () => {
  const pwd = newMasterPassword.value.trim()
  if (!pwd) return
  try {
    const hashed = await hashPassword(pwd)
    await $fetch('/api/settings/password', {
      method: 'PUT',
      body: { passwordHash: hashed },
    })
    newMasterPassword.value = ''
    passwordSavedMsg.value = 'Password berhasil diperbarui.'
    setTimeout(() => {
      passwordSavedMsg.value = ''
    }, 2500)
  } catch {
    passwordSavedMsg.value = 'Gagal menyimpan password.'
  }
}
const activeTab = ref<'session' | 'master'>('session')
const showNewSessionModal = ref(false)
const masterGroups = ref<Group[]>(getDefaultMasterGroups())
const newTierName = ref('')
const masterNewPlayerNames = ref<Record<string, string>>({})

const loadMasterGroups = async () => {
  try {
    const res = await $fetch<{ groups: Group[] | null }>('/api/settings/master')
    if (Array.isArray(res?.groups)) {
      masterGroups.value = res.groups.map((g) => ({
        tier: g.tier,
        shuttlecocks: g.shuttlecocks || 0,
        players: (g.players || []).map((p) => ({ name: p.name, isPaid: false })),
      }))
    }
  } catch {
    // keep default
  }
}

const saveMasterToStorage = async () => {
  try {
    await $fetch('/api/settings/master', {
      method: 'PUT',
      body: { groups: masterGroups.value },
    })
  } catch (err) {
    console.error('Failed to save master groups:', err)
  }
}

const addMasterTier = () => {
  const name = newTierName.value.trim()
  if (!name) return
  if (masterGroups.value.some((g) => g.tier.toLowerCase() === name.toLowerCase())) return
  masterGroups.value.push({ tier: name, shuttlecocks: 0, players: [] })
  newTierName.value = ''
  saveMasterToStorage()
}

const removeMasterTier = (idx: number) => {
  const tierName = masterGroups.value[idx]?.tier
  if (!window.confirm(`Hapus klasifikasi "${tierName}" dari Master?`)) return
  masterGroups.value.splice(idx, 1)
  saveMasterToStorage()
}

const addMasterPlayer = (tier: string) => {
  const name = masterNewPlayerNames.value[tier]?.trim()
  if (!name) return
  const group = masterGroups.value.find((g) => g.tier === tier)
  if (group) {
    group.players.push({ name, isPaid: false })
    masterNewPlayerNames.value[tier] = ''
    saveMasterToStorage()
  }
}

const removeMasterPlayer = (tier: string, idx: number) => {
  const group = masterGroups.value.find((g) => g.tier === tier)
  if (group) {
    const playerName = group.players[idx]?.name || 'player ini'
    if (!window.confirm(`Hapus ${playerName} dari Master ${tier}?`)) return
    group.players.splice(idx, 1)
    saveMasterToStorage()
  }
}

const createDefaultSession = (copyFromMaster = false): Session => ({
  date: new Date().toISOString().slice(0, 10),
  courtPrice: 220000,
  shuttlecockPrice: 11000,
  bankInfo: 'Tf ke 764xxx2880 (bca) a/n Handi Luther Subroto',
  groups: copyFromMaster
    ? masterGroups.value.map((g) => ({
        tier: g.tier,
        shuttlecocks: g.shuttlecocks || 0,
        players: g.players.map((p) => ({ name: p.name, isPaid: false })),
      }))
    : masterGroups.value.map((g) => ({
        tier: g.tier,
        shuttlecocks: 0,
        players: [],
      })),
})

interface CourtBooking {
  hours: number
  rate: number
}

const courtBookings = ref<CourtBooking[]>([
  { hours: 2, rate: 55000 },
  { hours: 2, rate: 55000 },
])

const updateCourtPrice = () => {
  currentSession.value.courtPrice = courtBookings.value.reduce(
    (sum, c) => sum + (c.hours || 0) * (c.rate || 0),
    0
  )
}

const addCourtBooking = () => {
  courtBookings.value.push({ hours: 1, rate: 55000 })
  updateCourtPrice()
}

const removeCourtBooking = (index: number) => {
  if (!window.confirm(`Hapus Lapangan ${index + 1}?`)) return
  courtBookings.value.splice(index, 1)
  updateCourtPrice()
}

const sessions = ref<Session[]>([])
const currentSession = ref<Session>(createDefaultSession())
const newPlayerNames = ref<Record<TierName, string>>({
  'Main Keras': '',
  'Main Sedang': '',
  Perempuan: '',
})
const isSaving = ref(false)
const isLoading = ref(false)
const copied = ref(false)
const statusMessage = ref('')

// Formatting helpers
const formatIDR = (val: number): string =>
  new Intl.NumberFormat('id-ID').format(Math.round(val))

const formatInputIDR = (val: number): string =>
  val ? new Intl.NumberFormat('id-ID').format(val) : '0'

const parseInputIDR = (raw: string): number =>
  Number(raw.replace(/\D/g, '')) || 0

const roundNearest100 = (val: number): number =>
  Math.round(val / 100) * 100

// Core reactive calculations
const totalPlayers = computed(() =>
  currentSession.value.groups.reduce((sum, g) => sum + g.players.length, 0)
)

const totalShuttlecocks = computed(() =>
  currentSession.value.groups.reduce((sum, g) => sum + (g.shuttlecocks || 0), 0)
)

const totalShuttlecockCost = computed(
  () => totalShuttlecocks.value * (currentSession.value.shuttlecockPrice || 0)
)

const courtCostPerPerson = computed(() =>
  totalPlayers.value > 0
    ? currentSession.value.courtPrice / totalPlayers.value
    : 0
)

const groupBreakdowns = computed(() =>
  currentSession.value.groups.map((group) => {
    const playerCount = group.players.length
    const shuttleCost =
      (group.shuttlecocks || 0) * (currentSession.value.shuttlecockPrice || 0)
    const shuttlePerPerson = playerCount > 0 ? shuttleCost / playerCount : 0
    const rawTotalPerPerson =
      playerCount > 0 ? courtCostPerPerson.value + shuttlePerPerson : 0
    const roundedTotalPerPerson = roundNearest100(rawTotalPerPerson)

    return {
      ...group,
      playerCount,
      shuttleCost,
      shuttlePerPerson,
      rawTotalPerPerson,
      roundedTotalPerPerson,
    }
  })
)

// Exact WhatsApp plain-text generator
const whatsappText = computed(() => {
  const s = currentSession.value
  const lines: string[] = []

  lines.push('PATUNGAN BADMINTON')
  lines.push('')
  lines.push(
    `Lapangan: Rp ${formatIDR(s.courtPrice)} / ${totalPlayers.value} orang = Rp ${formatIDR(courtCostPerPerson.value)} / orang`
  )
  lines.push(`Harga Kok: Rp ${formatIDR(s.shuttlecockPrice)} / pcs`)
  lines.push(
    `Total Kok: ${totalShuttlecocks.value} pcs = Rp ${formatIDR(totalShuttlecockCost.value)}`
  )
  lines.push('')
  lines.push('')

  groupBreakdowns.value.forEach((g, idx) => {
    lines.push(
      `*${g.tier.toUpperCase()} - Rp ${formatIDR(g.roundedTotalPerPerson)} / ORANG*`
    )
    lines.push(
      `Kok: ${g.shuttlecocks} pcs x Rp ${formatIDR(s.shuttlecockPrice)} = Rp ${formatIDR(g.shuttleCost)}`
    )
    lines.push(
      `Kok / orang: Rp ${formatIDR(g.shuttleCost)} / ${g.playerCount} orang = Rp ${formatIDR(g.shuttlePerPerson)}`
    )
    lines.push(
      `Hitung: Rp ${formatIDR(courtCostPerPerson.value)} (lap) + Rp ${formatIDR(g.shuttlePerPerson)} (kok) = Rp ${formatIDR(g.rawTotalPerPerson)} -> Rp ${formatIDR(g.roundedTotalPerPerson)}`
    )
    lines.push('')

    g.players.forEach((p, pIdx) => {
      const check = p.isPaid ? '✅' : ''
      lines.push(
        `${pIdx + 1}. ${p.name} - Rp ${formatIDR(g.roundedTotalPerPerson)}${check}`
      )
    })

    if (idx < groupBreakdowns.value.length - 1) {
      lines.push('')
    }
  })

  if (s.bankInfo) {
    lines.push('')
    lines.push(s.bankInfo)
  }

  return lines.join('\n')
})

// Clipboard copy
const copyToClipboard = async () => {
  try {
    await navigator.clipboard.writeText(whatsappText.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    statusMessage.value = 'Failed to copy to clipboard.'
  }
}

// CRUD actions
const fetchSessions = async () => {
  isLoading.value = true
  try {
    const data = await $fetch<Session[]>('/api/sessions')
    sessions.value = data
    if (data.length > 0 && !currentSession.value._id) {
      currentSession.value = JSON.parse(JSON.stringify(data[0]))
    }
  } catch {
    statusMessage.value = 'Could not load sessions from database.'
  } finally {
    isLoading.value = false
  }
}

const saveSession = async () => {
  isSaving.value = true
  statusMessage.value = ''
  try {
    if (currentSession.value._id) {
      const updated = await $fetch<Session>(
        `/api/sessions/${currentSession.value._id}`,
        { method: 'PUT', body: currentSession.value }
      )
      currentSession.value = updated
      const idx = sessions.value.findIndex((s) => s._id === updated._id)
      if (idx !== -1) sessions.value[idx] = updated
      statusMessage.value = 'Session updated.'
    } else {
      const created = await $fetch<Session>('/api/sessions', {
        method: 'POST',
        body: currentSession.value,
      })
      currentSession.value = created
      sessions.value.unshift(created)
      statusMessage.value = 'Session saved.'
    }
  } catch {
    statusMessage.value = 'Error saving session.'
  } finally {
    isSaving.value = false
  }
}

const deleteSession = async (id?: string, dateLabel?: string) => {
  if (!id) return
  if (!window.confirm(`Hapus session tanggal ${dateLabel || id}?`)) return
  try {
    await $fetch(`/api/sessions/${id}`, { method: 'DELETE' })
    sessions.value = sessions.value.filter((s) => s._id !== id)
    currentSession.value =
      sessions.value.length > 0
        ? JSON.parse(JSON.stringify(sessions.value[0]))
        : createDefaultSession()
    statusMessage.value = 'Session deleted.'
  } catch {
    statusMessage.value = 'Error deleting session.'
  }
}

const saveAsMasterRoster = () => {
  if (!import.meta.client) return
  const masterData = currentSession.value.groups.map((g) => ({
    tier: g.tier,
    shuttlecocks: g.shuttlecocks || 0,
    players: g.players.map((p) => ({ name: p.name, isPaid: false })),
  }))
  localStorage.setItem(MASTER_ROSTER_KEY, JSON.stringify(masterData))
  statusMessage.value = 'Master roster saved! New sessions will use this list.'
}

const startNewSession = () => {
  showNewSessionModal.value = true
}

const confirmNewSession = (copyFromMaster: boolean) => {
  currentSession.value = createDefaultSession(copyFromMaster)
  showNewSessionModal.value = false
  activeTab.value = 'session'
  statusMessage.value = copyFromMaster
    ? 'New session created from Master.'
    : 'New empty session created.'
}

const selectSession = (session: Session) => {
  currentSession.value = JSON.parse(JSON.stringify(session))
  statusMessage.value = ''
}

const addPlayer = (tier: TierName) => {
  const name = newPlayerNames.value[tier]?.trim()
  if (!name) return
  const group = currentSession.value.groups.find((g) => g.tier === tier)
  if (group) {
    group.players.push({ name, isPaid: false })
    newPlayerNames.value[tier] = ''
  }
}

const removePlayer = (tier: TierName, index: number) => {
  const group = currentSession.value.groups.find((g) => g.tier === tier)
  if (group) {
    const playerName = group.players[index]?.name || 'player ini'
    if (!window.confirm(`Hapus ${playerName} dari ${tier}?`)) return
    group.players.splice(index, 1)
  }
}

const bgImageUrl = ref('')
const isUploadingBg = ref(false)
const bgFileInput = ref<HTMLInputElement | null>(null)

const loadBgImage = async () => {
  try {
    const res = await $fetch<{ url: string }>('/api/settings/bg')
    bgImageUrl.value = res?.url || '/images/pb-cra.jpg'
  } catch {
    bgImageUrl.value = '/images/pb-cra.jpg'
  }
}

const compressImageToDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const maxWidth = 1200
        const scale = img.width > maxWidth ? maxWidth / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas not supported'))
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.onerror = () => reject(new Error('Invalid image'))
      img.src = String(reader.result)
    }
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.readAsDataURL(file)
  })
}

const handleBgUpload = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  isUploadingBg.value = true
  try {
    const dataUrl = await compressImageToDataUrl(file)
    const res = await $fetch<{ url: string }>('/api/settings/bg', {
      method: 'PUT',
      body: { dataUrl },
    })
    if (res?.url) bgImageUrl.value = res.url
  } catch (err) {
    console.error('Failed to upload background:', err)
    window.alert('Gagal mengunggah gambar. Pastikan file berupa gambar yang valid.')
  } finally {
    isUploadingBg.value = false
    input.value = ''
  }
}

onMounted(() => {
  if (import.meta.client && sessionStorage.getItem(UNLOCKED_SESSION_KEY) === '1') {
    isUnlocked.value = true
  }
  loadBgImage()
  loadMasterGroups()
  fetchSessions()
})
</script>

<template>
  <!-- Lock Screen -->
  <div
    v-if="!isUnlocked"
    class="flex min-h-screen items-center justify-center bg-[#F7F9FC] px-4 py-8 text-slate-900 antialiased"
  >
    <div class="w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
      <div class="relative h-52 w-full bg-slate-100">
        <img
          v-if="bgImageUrl"
          :src="bgImageUrl"
          alt="PB CRA"
          class="h-full w-full object-cover"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-slate-900/70 via-slate-900/20 to-transparent" />
        <div class="absolute bottom-4 left-5 text-white">
          <span class="inline-block rounded-lg bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wider">
            PB CRA
          </span>
          <h1 class="mt-1 text-lg font-semibold tracking-tight">Patungan Badminton</h1>
        </div>
      </div>

      <form class="space-y-4 p-6" @submit.prevent="unlockApp">
        <div>
          <label class="mb-1.5 block text-xs font-medium text-slate-500">Lock Password</label>
          <input
            v-model="lockPasswordInput"
            type="password"
            placeholder="Masukkan password..."
            autofocus
            class="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
          />
          <p v-if="lockError" class="mt-1.5 text-xs font-medium text-red-500">
            {{ lockError }}
          </p>
        </div>
        <button
          type="submit"
          class="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
        >
          Masuk
        </button>
      </form>
    </div>
  </div>

  <div v-else class="min-h-screen bg-[#F7F9FC] text-slate-900 antialiased">
    <header class="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:gap-3 sm:px-5 sm:py-3.5">
        <button
          type="button"
          class="flex items-center gap-3 text-left transition hover:opacity-80"
          @click="activeTab = 'session'"
        >
          <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-[11px] font-bold tracking-tight text-white">
            CRA
          </div>
          <div>
            <h1 class="text-base font-semibold tracking-tight text-slate-900">PB CRA</h1>
            <p class="text-[11px] text-slate-400">Patungan Badminton</p>
          </div>
        </button>
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            class="rounded-xl px-3.5 py-2 text-xs font-medium transition"
            :class="
              activeTab === 'session'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
            "
            @click="activeTab = 'session'"
          >
            Session
          </button>
          <button
            type="button"
            class="rounded-xl px-3.5 py-2 text-xs font-medium transition"
            :class="
              activeTab === 'master'
                ? 'bg-blue-50 text-blue-700'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
            "
            @click="activeTab = 'master'"
          >
            Master Data
          </button>
          <div class="mx-1 hidden h-4 w-px bg-slate-200 sm:block" />
          <button
            type="button"
            class="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
            @click="startNewSession"
          >
            + New Session
          </button>
          <button
            v-if="activeTab === 'session'"
            type="button"
            :disabled="isSaving"
            class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
            @click="saveSession"
          >
            {{ isSaving ? 'Saving...' : currentSession._id ? 'Update' : 'Save' }}
          </button>
          <button
            type="button"
            class="rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            title="Kunci / Logout"
            @click="lockApp"
          >
            Logout
          </button>
        </div>
      </div>
    </header>

    <!-- Master Data Tab -->
    <main v-if="activeTab === 'master'" class="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <img
              :src="bgImageUrl"
              alt="Foto Login"
              class="h-12 w-20 rounded-lg border border-slate-200 object-cover"
            />
            <div>
              <h2 class="text-sm font-semibold text-slate-800">Foto Halaman Login</h2>
              <p class="text-xs text-slate-500">
                Gambar lama otomatis terhapus saat diganti.
              </p>
            </div>
          </div>
          <div>
            <input
              ref="bgFileInput"
              type="file"
              accept="image/*"
              class="hidden"
              @change="handleBgUpload"
            />
            <button
              type="button"
              :disabled="isUploadingBg"
              class="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
              @click="bgFileInput?.click()"
            >
              {{ isUploadingBg ? 'Mengunggah...' : 'Ganti Foto' }}
            </button>
          </div>
        </div>
      </section>

      <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 class="mb-1 text-base font-semibold text-slate-800">Master Klasifikasi & Pemain</h2>
        <p class="mb-4 text-xs text-slate-500">
          Atur daftar tingkat permainan dan pemain tetap di sini. Data ini bisa di-copy saat membuat New Session.
        </p>
        <form class="flex flex-col gap-2 sm:flex-row" @submit.prevent="addMasterTier">
          <input
            v-model="newTierName"
            type="text"
            placeholder="Tambah klasifikasi baru (misal: Pemula)..."
            class="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            class="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition sm:w-auto"
          >
            + Tambah Klasifikasi
          </button>
        </form>
      </section>

      <section
        v-for="(group, gIdx) in masterGroups"
        :key="group.tier"
        class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div class="flex min-w-0 flex-1 items-center gap-2">
            <input
              v-model="group.tier"
              type="text"
              class="min-w-0 flex-1 rounded border border-transparent px-1.5 py-0.5 text-base font-bold text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none sm:flex-none"
              @change="saveMasterToStorage"
            />
            <span class="shrink-0 text-xs text-slate-500">({{ group.players.length }} pemain)</span>
          </div>
          <button
            type="button"
            class="shrink-0 rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
            @click="removeMasterTier(gIdx)"
          >
            Hapus Klasifikasi
          </button>
        </div>

        <form class="mb-3 flex gap-2" @submit.prevent="addMasterPlayer(group.tier)">
          <input
            v-model="masterNewPlayerNames[group.tier]"
            type="text"
            :placeholder="`Tambah pemain ke ${group.tier}...`"
            class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            class="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition"
          >
            Add
          </button>
        </form>

        <ul v-if="group.players.length > 0" class="divide-y divide-slate-100">
          <li
            v-for="(player, pIdx) in group.players"
            :key="pIdx"
            class="flex items-center justify-between py-2 text-sm"
          >
            <div class="flex items-center gap-2.5">
              <span class="w-5 text-xs text-slate-400">{{ pIdx + 1 }}.</span>
              <span class="font-medium">{{ player.name }}</span>
            </div>
            <button
              type="button"
              class="rounded px-2 py-0.5 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
              @click="removeMasterPlayer(group.tier, pIdx)"
            >
              Remove
            </button>
          </li>
        </ul>
        <p v-else class="py-2 text-center text-xs text-slate-400">Belum ada pemain.</p>
      </section>

      <!-- Update Lock Password -->
      <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div class="mb-2 flex items-center justify-between">
          <h2 class="text-base font-semibold text-slate-800">Keamanan (Lock Password)</h2>
          <span v-if="passwordSavedMsg" class="text-xs font-medium text-blue-600">
            {{ passwordSavedMsg }}
          </span>
        </div>
        <p class="mb-3 text-xs text-slate-500">
          Ubah password untuk membuka aplikasi (default: <code class="rounded bg-slate-100 px-1 py-0.5">pbcra</code>).
        </p>
        <form class="flex flex-col gap-2 sm:flex-row" @submit.prevent="updateMasterPassword">
          <input
            v-model="newMasterPassword"
            type="password"
            placeholder="Password baru..."
            class="w-full flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            class="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition sm:w-auto"
          >
            Update Password
          </button>
        </form>
      </section>
    </main>

    <!-- Session Tab -->
    <main v-else class="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-12">
      <!-- Left Column: Session Controls & Groups -->
      <div class="space-y-6 lg:col-span-7">
        <!-- Saved Sessions Bar -->
        <section v-if="sessions.length > 0" class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Saved Sessions
          </h2>
          <div class="flex flex-wrap gap-2">
            <div
              v-for="s in sessions"
              :key="s._id"
              class="flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm cursor-pointer transition"
              :class="
                currentSession._id === s._id
                  ? 'border-blue-600 bg-blue-50 text-blue-800 font-medium'
                  : 'border-slate-200 hover:bg-slate-50'
              "
              @click="selectSession(s)"
            >
              <span>{{ s.date }}</span>
              <button
                type="button"
                class="ml-1 text-slate-400 hover:text-red-600"
                title="Delete session"
                @click.stop="deleteSession(s._id, s.date)"
              >
                &times;
              </button>
            </div>
          </div>
        </section>

        <!-- Session Settings -->
        <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-base font-semibold text-slate-800">Session Details</h2>
            <span v-if="statusMessage" class="text-xs font-medium text-blue-700">
              {{ statusMessage }}
            </span>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-600">Play Date</label>
              <input
                v-model="currentSession.date"
                type="date"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-600">Court Price (IDR)</label>
              <input
                :value="formatInputIDR(currentSession.courtPrice)"
                type="text"
                inputmode="numeric"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                @input="currentSession.courtPrice = parseInputIDR(($event.target as HTMLInputElement).value)"
              />
              <div class="mt-2 space-y-1.5">
                <div
                  v-for="(court, idx) in courtBookings"
                  :key="idx"
                  class="flex items-center gap-1.5 text-xs"
                >
                  <span class="w-12 text-[11px] text-slate-500">Lap {{ idx + 1 }}</span>
                  <input
                    v-model.number="court.hours"
                    type="number"
                    min="0.5"
                    step="0.5"
                    class="w-14 rounded border border-slate-200 px-1.5 py-1 text-center"
                    title="Durasi (jam)"
                    @input="updateCourtPrice"
                  />
                  <span class="text-[11px] text-slate-400">jam &times;</span>
                  <input
                    :value="formatInputIDR(court.rate)"
                    type="text"
                    inputmode="numeric"
                    class="w-24 rounded border border-slate-200 px-2 py-1"
                    title="Harga per jam"
                    @input="
                      court.rate = parseInputIDR(($event.target as HTMLInputElement).value);
                      updateCourtPrice()
                    "
                  />
                  <button
                    v-if="courtBookings.length > 1"
                    type="button"
                    class="px-1 text-slate-400 hover:text-red-600"
                    title="Hapus lapangan"
                    @click="removeCourtBooking(idx)"
                  >
                    &times;
                  </button>
                </div>
                <button
                  type="button"
                  class="text-[11px] font-medium text-blue-700 hover:underline"
                  @click="addCourtBooking"
                >
                  + Tambah Lapangan
                </button>
              </div>
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-600">Shuttlecock Base Price (IDR)</label>
              <input
                :value="formatInputIDR(currentSession.shuttlecockPrice)"
                type="text"
                inputmode="numeric"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                @input="currentSession.shuttlecockPrice = parseInputIDR(($event.target as HTMLInputElement).value)"
              />
            </div>
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-600">Transfer / Bank Info</label>
              <input
                v-model="currentSession.bankInfo"
                type="text"
                class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <!-- Summary Pills -->
          <div class="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span class="rounded-md bg-slate-100 px-2.5 py-1">
              Total Players: <strong>{{ totalPlayers }}</strong>
            </span>
            <span class="rounded-md bg-slate-100 px-2.5 py-1">
              Court / Person: <strong>Rp {{ formatIDR(courtCostPerPerson) }}</strong>
            </span>
            <span class="rounded-md bg-slate-100 px-2.5 py-1">
              Total Kok: <strong>{{ totalShuttlecocks }} pcs (Rp {{ formatIDR(totalShuttlecockCost) }})</strong>
            </span>
          </div>
        </section>

        <!-- 3 Tier Groups -->
        <section
          v-for="group in groupBreakdowns"
          :key="group.tier"
          class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 class="text-base font-bold text-slate-800">{{ group.tier }}</h3>
              <p class="text-xs text-slate-500">
                {{ group.playerCount }} orang &middot;
                <span class="font-semibold text-blue-700">
                  Rp {{ formatIDR(group.roundedTotalPerPerson) }} / orang
                </span>
              </p>
            </div>
            <div class="flex items-center gap-2">
              <label class="text-xs font-medium text-slate-600">Kok (pcs):</label>
              <input
                v-model.number="
                  currentSession.groups.find((g) => g.tier === group.tier)!.shuttlecocks
                "
                type="number"
                min="0"
                class="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-center focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <!-- Add Player Form -->
          <form class="mb-3 flex gap-2" @submit.prevent="addPlayer(group.tier)">
            <input
              v-model="newPlayerNames[group.tier]"
              type="text"
              :placeholder="`Add player to ${group.tier}...`"
              class="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              class="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 transition"
            >
              Add
            </button>
          </form>

          <!-- Player List -->
          <ul v-if="group.players.length > 0" class="divide-y divide-slate-100">
            <li
              v-for="(player, idx) in group.players"
              :key="idx"
              class="flex items-center justify-between py-2 text-sm"
            >
              <div class="flex items-center gap-2.5">
                <span class="w-5 text-xs text-slate-400">{{ idx + 1 }}.</span>
                <span :class="{ 'line-through text-slate-400': false }" class="font-medium">
                  {{ player.name }}
                </span>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="rounded-full px-2.5 py-0.5 text-xs font-semibold transition"
                  :class="
                    player.isPaid
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-amber-100 text-amber-800'
                  "
                  @click="player.isPaid = !player.isPaid"
                >
                  {{ player.isPaid ? 'Paid ✅' : 'Unpaid' }}
                </button>
                <button
                  type="button"
                  class="rounded px-1.5 py-0.5 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="Remove player"
                  @click="removePlayer(group.tier, idx)"
                >
                  Remove
                </button>
              </div>
            </li>
          </ul>
          <p v-else class="py-2 text-center text-xs text-slate-400">
            No players in {{ group.tier }} yet.
          </p>
        </section>
      </div>

      <!-- Right Column: Live WhatsApp Preview & Copy -->
      <div class="lg:col-span-5">
        <div class="sticky top-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-base font-semibold text-slate-800">WhatsApp Share Preview</h2>
          <button
            type="button"
            class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
            @click="copyToClipboard"
          >
            {{ copied ? 'Copied ✓' : 'Copy Text' }}
          </button>
          </div>
          <pre
            class="max-h-[75vh] overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100"
          >{{ whatsappText }}</pre>
        </div>
      </div>
    </main>
    <!-- New Session Choice Modal -->
    <div
      v-if="showNewSessionModal"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
    >
      <div class="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
        <h3 class="text-base font-bold text-slate-800">Buat Session Baru</h3>
        <p class="mt-1 text-sm text-slate-600">
          Apakah ingin copy daftar pemain dari Master Data?
        </p>
        <div class="mt-4 flex flex-col gap-2">
          <button
            type="button"
            class="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
            @click="confirmNewSession(true)"
          >
            Ya, Copy dari Master
          </button>
          <button
            type="button"
            class="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            @click="confirmNewSession(false)"
          >
            Tidak, Mulai Kosong
          </button>
          <button
            type="button"
            class="mt-1 w-full rounded-lg px-4 py-1.5 text-xs text-slate-500 hover:text-slate-700"
            @click="showNewSessionModal = false"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
