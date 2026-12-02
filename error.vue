<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

if (props.error?.statusCode === 404) {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-[#F7F9FC] p-6 text-center text-slate-700">
    <div class="space-y-3">
      <p class="text-sm font-medium">Mengalihkan ke halaman utama...</p>
      <button
        type="button"
        class="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
        @click="clearError({ redirect: '/' })"
      >
        Kembali ke Beranda
      </button>
    </div>
  </div>
</template>
