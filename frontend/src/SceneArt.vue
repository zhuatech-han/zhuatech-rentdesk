<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
defineProps({ kind: { type: String, required: true } });
</script>
<template>
  <svg
    viewBox="0 0 220 148"
    aria-hidden="true"
    fill="#263849"
    stroke="#152535"
    stroke-width="2.5"
    stroke-linejoin="round"
  >
    <ellipse cx="110" cy="130" rx="72" ry="6" fill="#d8e1e8" stroke="none" />
    <g v-if="kind === 'CAM'">
      <path d="M43 42h37l11-16h39l9 16h40v72H43z" />
      <rect x="34" y="39" rx="10" width="45" height="78" fill="#344b60" />
      <rect x="44" y="32" width="26" height="7" rx="3" />
      <path d="M45 57h21m-21 7h21m-21 7h21m-21 7h21" stroke="#60788b" />
      <rect x="150" y="31" width="21" height="10" rx="3" fill="#506779" />
      <path d="M101 36h18m34 17h14" stroke="#eff5fa" stroke-width="4" />
      <circle cx="114" cy="83" r="43" fill="#101e2b" stroke="#536e82" />
      <circle cx="114" cy="83" r="36" stroke="#bdcbd4" />
      <circle
        cx="114"
        cy="83"
        r="27"
        fill="#143853"
        stroke="#071626"
        stroke-width="6"
      />
      <circle cx="114" cy="83" r="13" fill="#0c2030" />
      <path
        d="M96 81q2-16 18-17"
        stroke="#75c1dc"
        stroke-width="5"
        fill="none"
      />
      <circle cx="125" cy="95" r="4" fill="#5195d4" stroke="none" />
    </g>
    <g v-else-if="kind === 'MIC'">
      <g
        v-for="n in 2"
        :key="n"
        :transform="'translate(' + (n * 64 - 39) + ' 0)'"
      >
        <rect x="26" y="29" width="52" height="75" rx="12" fill="#43596b" />
        <rect x="20" y="32" width="52" height="72" rx="12" />
        <circle cx="46" cy="56" r="12" fill="#12202a" />
        <path d="M39 56h14m-7-7v14" stroke="#83a2b4" />
        <circle cx="59" cy="87" r="3" fill="#56e2c3" />
      </g>
      <rect x="46" y="90" width="126" height="37" rx="8" />
      <rect x="55" y="98" width="78" height="21" rx="4" fill="#0d1d2c" />
      <path d="M61 105h58m-58 7h45" stroke="#64caba" stroke-dasharray="3 2" />
      <circle cx="151" cy="109" r="10" fill="#648196" />
    </g>
    <g v-else-if="kind === 'LED'">
      <path
        d="M110 81v48m0-19-32 18m32-18 32 18M43 52v41l67 5 67-5V52"
        fill="none"
        stroke-width="5"
      />
      <rect x="50" y="16" width="120" height="72" rx="6" />
      <rect x="57" y="23" width="106" height="58" rx="3" fill="#fffae8" />
      <path
        v-for="n in 5"
        :key="n"
        :d="'M65 ' + (n * 10 + 22) + 'h93'"
        stroke="#efca84"
        stroke-width="4"
        stroke-dasharray="4 6"
      />
    </g>
    <g v-else-if="kind === 'PRO'">
      <path d="M32 67l26-29h108l22 29" fill="#eff5f7" />
      <rect x="32" y="64" width="156" height="58" rx="12" fill="#b3c5d2" />
      <rect x="41" y="70" width="138" height="44" rx="10" />
      <circle cx="145" cy="92" r="20" stroke="#718ea5" />
      <circle cx="145" cy="92" r="14" fill="#205079" />
      <circle cx="140" cy="87" r="5" fill="#92d2e8" />
      <path
        d="M55 83h55m-55 9h55m-55 9h55"
        stroke="#869bad"
        stroke-dasharray="3 3"
      />
    </g>
    <g v-else-if="kind === 'LENS'">
      <rect x="68" y="23" width="84" height="104" rx="8" />
      <rect x="62" y="31" width="96" height="49" rx="4" />
      <path
        d="M68 54h84"
        stroke="#526778"
        stroke-width="35"
        stroke-dasharray="2 4"
      />
      <path d="M69 85h82" stroke="#d48248" stroke-width="4" />
      <rect x="94" y="94" width="32" height="14" fill="#152436" />
      <path d="M102 101h16" stroke="#b6cad5" />
    </g>
    <g v-else-if="kind === 'REC'">
      <path d="M90 51l40-32m0 32L90 19" stroke-width="16" stroke="#536a7b" />
      <rect x="80" y="42" width="60" height="85" rx="8" />
      <rect x="87" y="50" width="46" height="26" fill="#78c1dc" />
      <path d="M92 60h30m-30 7h22" />
      <circle cx="110" cy="101" r="15" fill="#506577" />
      <circle cx="110" cy="101" r="8" fill="#ec6958" />
    </g>
    <g v-else>
      <path d="M40 51l70-26 70 26v58l-70 21-70-21z" fill="#60768c" />
      <path
        d="M40 51l70 24 70-24m-70 24v55M76 37l71 25v24"
        stroke="#d7e2ed"
        fill="none"
      />
    </g>
  </svg>
</template>
