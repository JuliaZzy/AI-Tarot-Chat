import { test } from 'node:test'
import assert from 'node:assert/strict'
import { template } from './sync-ui.mjs'

test('preserves dynamic classes, text, event propagation and custom props', () => {
  const result = template('<view class="chip {{active ? \'on\' : \'\'}}" data-index="{{index}}" catchtap="choose"><card-face reversed="{{true}}" />{{label}}</view>')
  assert.match(result, /:class=/)
  assert.match(result, /:data-index="\(index\)"/)
  assert.match(result, /@tap\.stop="choose"/)
  assert.match(result, /:reversed="\(true\)"/)
  assert.match(result, /\{\{label\}\}/)
})

test('preserves nested loop aliases and conditional branches', () => {
  const result = template('<block wx:for="{{groups}}" wx:key="id"><view wx:for="{{item.cards}}" wx:for-item="card" wx:key="id"><text wx:if="{{card.used}}">A</text><text wx:else>B</text></view></block>')
  assert.match(result, /<template v-for="\(item, index\) in groups" :key="item.id">/)
  assert.match(result, /v-for="\(card, index\) in item.cards" :key="card.id"/)
  assert.match(result, /v-if="card.used"/)
  assert.match(result, /v-else/)
  assert.match(result, /<\/template>/)
})
