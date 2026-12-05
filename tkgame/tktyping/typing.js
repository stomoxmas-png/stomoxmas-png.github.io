'use strict';

// タイピングの部品。お題の一覧と、ローマ字の入力判定。
// 画面にはお題（漢字まじり）と読み（ひらがな）を出し、読みをローマ字で打つ。
// battle.js から、pickTopic / createTyper を使う。

// ===== お題 =====
// text: 画面に出す言葉（漢字・ひらがな） / yomi: 読み（ひらがなだけ。これをローマ字で打つ）
const WORDS = [ // 斧使い・盾持ち・弓使いのお題（単語）。小学4〜6年生が分かる言葉。漢字の熟語だけでなく、ひらがな・カタカナの言葉も入れる。記号なし
  { text: '教室', yomi: 'きょうしつ' }, { text: '学級', yomi: 'がっきゅう' }, { text: '給食', yomi: 'きゅうしょく' },
  { text: '運動', yomi: 'うんどう' }, { text: '運動会', yomi: 'うんどうかい' }, { text: '体育', yomi: 'たいいく' },
  { text: '算数', yomi: 'さんすう' }, { text: '社会', yomi: 'しゃかい' }, { text: '国語', yomi: 'こくご' },
  { text: '音楽', yomi: 'おんがく' }, { text: '図工', yomi: 'ずこう' }, { text: '遠足', yomi: 'えんそく' },
  { text: '校庭', yomi: 'こうてい' }, { text: '黒板', yomi: 'こくばん' }, { text: '教科書', yomi: 'きょうかしょ' },
  { text: '鉛筆', yomi: 'えんぴつ' }, { text: '定規', yomi: 'じょうぎ' }, { text: '辞典', yomi: 'じてん' },
  { text: '地球', yomi: 'ちきゅう' }, { text: '季節', yomi: 'きせつ' }, { text: '天気', yomi: 'てんき' },
  { text: '温度', yomi: 'おんど' }, { text: '昆虫', yomi: 'こんちゅう' }, { text: '植物', yomi: 'しょくぶつ' },
  { text: '動物', yomi: 'どうぶつ' }, { text: '感想', yomi: 'かんそう' }, { text: '努力', yomi: 'どりょく' },
  { text: '勇気', yomi: 'ゆうき' }, { text: '協力', yomi: 'きょうりょく' }, { text: '目標', yomi: 'もくひょう' },
  { text: '成長', yomi: 'せいちょう' }, { text: '結果', yomi: 'けっか' }, { text: '発表', yomi: 'はっぴょう' },
  { text: '練習', yomi: 'れんしゅう' }, { text: '健康', yomi: 'けんこう' }, { text: '笑顔', yomi: 'えがお' },
  { text: '仲間', yomi: 'なかま' }, { text: '友情', yomi: 'ゆうじょう' }, { text: '大会', yomi: 'たいかい' },
  { text: '勝負', yomi: 'しょうぶ' }, { text: '祭り', yomi: 'まつり' }, { text: '景色', yomi: 'けしき' },
  { text: '自然', yomi: 'しぜん' }, { text: '戦い', yomi: 'たたかい' }, { text: '友達', yomi: 'ともだち' },
  { text: '勇者', yomi: 'ゆうしゃ' }, { text: '太陽', yomi: 'たいよう' }, { text: '宝物', yomi: 'たからもの' },
  { text: '平和', yomi: 'へいわ' }, { text: '勝利', yomi: 'しょうり' }, { text: '手紙', yomi: 'てがみ' },
  // 熟語ではない言葉（ひらがな・カタカナ）。長音符（ー）は打ちにくいので使わない
  { text: 'うさぎ', yomi: 'うさぎ' }, { text: 'クリスマス', yomi: 'くりすます' }, { text: 'サンタ', yomi: 'さんた' },
  { text: 'ピアノ', yomi: 'ぴあの' }, { text: 'テレビ', yomi: 'てれび' }, { text: 'バナナ', yomi: 'ばなな' },
  { text: 'パンダ', yomi: 'ぱんだ' }, { text: 'プリン', yomi: 'ぷりん' }, { text: 'ライオン', yomi: 'らいおん' },
  { text: 'ペンギン', yomi: 'ぺんぎん' }, { text: 'シマウマ', yomi: 'しまうま' }, { text: 'オムライス', yomi: 'おむらいす' },
  { text: 'ミニトマト', yomi: 'みにとまと' }, { text: 'パイナップル', yomi: 'ぱいなっぷる' }, { text: 'ペットボトル', yomi: 'ぺっとぼとる' },
  { text: 'さかな', yomi: 'さかな' }, { text: 'くつした', yomi: 'くつした' }, { text: 'やきそば', yomi: 'やきそば' },
  { text: 'にんじん', yomi: 'にんじん' }, { text: 'ふうせん', yomi: 'ふうせん' }, { text: 'ゆうやけ', yomi: 'ゆうやけ' },
  { text: 'おばけ', yomi: 'おばけ' }, { text: 'かぶとむし', yomi: 'かぶとむし' }, { text: 'ことり', yomi: 'ことり' },
  { text: 'もみじ', yomi: 'もみじ' }, { text: 'たんぽぽ', yomi: 'たんぽぽ' }, { text: 'ひよこ', yomi: 'ひよこ' },
  { text: 'かたつむり', yomi: 'かたつむり' }, { text: 'ほたる', yomi: 'ほたる' }, { text: 'あじさい', yomi: 'あじさい' },
  { text: 'いただきます', yomi: 'いただきます' }, { text: 'ごちそうさま', yomi: 'ごちそうさま' }, { text: 'いってきます', yomi: 'いってきます' },
  { text: 'ただいま', yomi: 'ただいま' }, { text: 'こんばんは', yomi: 'こんばんは' },
  // 国や地名（カタカナ・漢字）
  { text: 'イタリア', yomi: 'いたりあ' }, { text: 'フランス', yomi: 'ふらんす' }, { text: 'ドイツ', yomi: 'どいつ' },
  { text: 'スペイン', yomi: 'すぺいん' }, { text: 'ブラジル', yomi: 'ぶらじる' }, { text: 'アメリカ', yomi: 'あめりか' },
  { text: 'カナダ', yomi: 'かなだ' }, { text: 'エジプト', yomi: 'えじぷと' }, { text: 'インド', yomi: 'いんど' },
  { text: 'ロシア', yomi: 'ろしあ' }, { text: 'オランダ', yomi: 'おらんだ' }, { text: 'ギリシャ', yomi: 'ぎりしゃ' },
  { text: 'メキシコ', yomi: 'めきしこ' }, { text: '中国', yomi: 'ちゅうごく' }, { text: '韓国', yomi: 'かんこく' },
  { text: '日本', yomi: 'にほん' }, { text: '北海道', yomi: 'ほっかいどう' }, { text: '沖縄', yomi: 'おきなわ' },
  // 四字熟語
  { text: '四面楚歌', yomi: 'しめんそか' }, { text: '一期一会', yomi: 'いちごいちえ' }, { text: '自画自賛', yomi: 'じがじさん' },
  { text: '起死回生', yomi: 'きしかいせい' }, { text: '温故知新', yomi: 'おんこちしん' }, { text: '五里霧中', yomi: 'ごりむちゅう' },
  { text: '天下無敵', yomi: 'てんかむてき' }, { text: '七転八起', yomi: 'しちてんはっき' }, { text: '以心伝心', yomi: 'いしんでんしん' },
  { text: '大器晩成', yomi: 'たいきばんせい' }, { text: '勇猛果敢', yomi: 'ゆうもうかかん' }, { text: '完全無欠', yomi: 'かんぜんむけつ' },
  { text: '一石二鳥', yomi: 'いっせきにちょう' }, { text: '十人十色', yomi: 'じゅうにんといろ' }, { text: '呉越同舟', yomi: 'ごえつどうしゅう' },
  { text: '臥薪嘗胆', yomi: 'がしんしょうたん' }, { text: '絶体絶命', yomi: 'ぜったいぜつめい' }, { text: '猪突猛進', yomi: 'ちょとつもうしん' },
  { text: '花鳥風月', yomi: 'かちょうふうげつ' }, { text: '針小棒大', yomi: 'しんしょうぼうだい' },
  // 7〜9文字の、熟語ではない言葉（ふつう・むずかしいで出る）
  { text: 'ジャングルジム', yomi: 'じゃんぐるじむ' }, { text: 'おたまじゃくし', yomi: 'おたまじゃくし' },
  { text: 'おやすみなさい', yomi: 'おやすみなさい' }, { text: 'おかえりなさい', yomi: 'おかえりなさい' },
  { text: 'ひまわりばたけ', yomi: 'ひまわりばたけ' }, { text: 'ちゃんばらごっこ', yomi: 'ちゃんばらごっこ' },
  { text: 'おはようございます', yomi: 'おはようございます' },
  // 7〜9文字（ふつう・むずかしいで出る）
  { text: '小学校', yomi: 'しょうがっこう' }, { text: '卒業式', yomi: 'そつぎょうしき' },
  { text: '入学式', yomi: 'にゅうがくしき' }, { text: '花火大会', yomi: 'はなびたいかい' },
  { text: '動物園', yomi: 'どうぶつえん' }, { text: '自己紹介', yomi: 'じこしょうかい' },
  { text: '百科事典', yomi: 'ひゃっかじてん' }, { text: '発表会', yomi: 'はっぴょうかい' },
  { text: '運動場', yomi: 'うんどうじょう' }, { text: '水泳大会', yomi: 'すいえいたいかい' },
  { text: '野球大会', yomi: 'やきゅうたいかい' }, { text: '学級委員', yomi: 'がっきゅういいん' },
  { text: '自由研究', yomi: 'じゆうけんきゅう' }, { text: '防災訓練', yomi: 'ぼうさいくんれん' },
  { text: '全校集会', yomi: 'ぜんこうしゅうかい' }, { text: '修学旅行', yomi: 'しゅうがくりょこう' },
  { text: '社会科見学', yomi: 'しゃかいかけんがく' },
  { text: '体力測定', yomi: 'たいりょくそくてい' }, { text: '委員会活動', yomi: 'いいんかいかつどう' },
  // 2文字の言葉（戦闘だけで出る。練習は3文字から）
  { text: '海', yomi: 'うみ' }, { text: '山', yomi: 'やま' }, { text: '空', yomi: 'そら' }, { text: '星', yomi: 'ほし' }, { text: '雪', yomi: 'ゆき' }, { text: '花', yomi: 'はな' }, { text: '川', yomi: 'かわ' }, { text: '犬', yomi: 'いぬ' }, { text: '猫', yomi: 'ねこ' }, { text: '月', yomi: 'つき' }, { text: '雨', yomi: 'あめ' }, { text: '風', yomi: 'かぜ' }, { text: '城', yomi: 'しろ' },
  // ここから下は、あとから足したお題（学校の道具・家の道具・食べ物・のりもの・町の場所・自然・都道府県）
  // 学校の道具・場所
  { text: '消しゴム', yomi: 'けしごむ' }, { text: '筆箱', yomi: 'ふでばこ' }, { text: 'ランドセル', yomi: 'らんどせる' },
  { text: '上靴', yomi: 'うわぐつ' }, { text: '下駄箱', yomi: 'げたばこ' }, { text: '画用紙', yomi: 'がようし' },
  { text: '絵の具', yomi: 'えのぐ' }, { text: '色鉛筆', yomi: 'いろえんぴつ' }, { text: '分度器', yomi: 'ぶんどき' },
  { text: 'コンパス', yomi: 'こんぱす' }, { text: 'ハサミ', yomi: 'はさみ' }, { text: 'のり', yomi: 'のり' },
  { text: '机', yomi: 'つくえ' }, { text: '椅子', yomi: 'いす' }, { text: '時間割', yomi: 'じかんわり' },
  { text: '黒板消し', yomi: 'こくばんけし' }, { text: '雑巾', yomi: 'ぞうきん' }, { text: '掃除', yomi: 'そうじ' },
  { text: 'ほうき', yomi: 'ほうき' }, { text: 'ちりとり', yomi: 'ちりとり' }, { text: '水筒', yomi: 'すいとう' },
  { text: '帽子', yomi: 'ぼうし' }, { text: '体操服', yomi: 'たいそうふく' }, { text: '縄跳び', yomi: 'なわとび' },
  { text: '跳び箱', yomi: 'とびばこ' }, { text: '鉄棒', yomi: 'てつぼう' }, { text: '平均台', yomi: 'へいきんだい' },
  { text: '砂場', yomi: 'すなば' }, { text: 'ブランコ', yomi: 'ぶらんこ' }, { text: '滑り台', yomi: 'すべりだい' },
  { text: '図書館', yomi: 'としょかん' }, { text: '保健室', yomi: 'ほけんしつ' }, { text: '職員室', yomi: 'しょくいんしつ' },
  { text: '体育館', yomi: 'たいいくかん' }, { text: '理科室', yomi: 'りかしつ' }, { text: '昇降口', yomi: 'しょうこうぐち' },
  { text: '廊下', yomi: 'ろうか' }, { text: '階段', yomi: 'かいだん' }, { text: '時計', yomi: 'とけい' },
  { text: '地図', yomi: 'ちず' }, { text: '地球儀', yomi: 'ちきゅうぎ' }, { text: '顕微鏡', yomi: 'けんびきょう' },
  { text: '虫眼鏡', yomi: 'むしめがね' }, { text: '実験', yomi: 'じっけん' }, { text: '磁石', yomi: 'じしゃく' },
  { text: '電池', yomi: 'でんち' }, { text: '天秤', yomi: 'てんびん' }, { text: '温度計', yomi: 'おんどけい' },
  { text: 'そろばん', yomi: 'そろばん' }, { text: '電卓', yomi: 'でんたく' }, { text: '下敷き', yomi: 'したじき' },
  { text: '付箋', yomi: 'ふせん' }, { text: '日記', yomi: 'にっき' }, { text: '連絡帳', yomi: 'れんらくちょう' },
  { text: '通知表', yomi: 'つうちひょう' }, { text: '宿題', yomi: 'しゅくだい' }, { text: '卒業', yomi: 'そつぎょう' },
  // 家の中のもの
  { text: '冷蔵庫', yomi: 'れいぞうこ' }, { text: '洗濯機', yomi: 'せんたくき' }, { text: '掃除機', yomi: 'そうじき' },
  { text: '炊飯器', yomi: 'すいはんき' }, { text: '電気', yomi: 'でんき' }, { text: '蛍光灯', yomi: 'けいこうとう' },
  { text: '布団', yomi: 'ふとん' }, { text: '枕', yomi: 'まくら' }, { text: '毛布', yomi: 'もうふ' },
  { text: '座布団', yomi: 'ざぶとん' }, { text: '食器', yomi: 'しょっき' }, { text: '茶碗', yomi: 'ちゃわん' },
  { text: '箸', yomi: 'はし' }, { text: 'お皿', yomi: 'おさら' }, { text: '包丁', yomi: 'ほうちょう' },
  { text: '鍋', yomi: 'なべ' }, { text: 'やかん', yomi: 'やかん' }, { text: '急須', yomi: 'きゅうす' },
  { text: '冷凍庫', yomi: 'れいとうこ' }, { text: '玄関', yomi: 'げんかん' }, { text: '台所', yomi: 'だいどころ' },
  { text: 'お風呂', yomi: 'おふろ' }, { text: '洗面所', yomi: 'せんめんじょ' }, { text: '歯ブラシ', yomi: 'はぶらし' },
  { text: '歯みがき', yomi: 'はみがき' }, { text: '石けん', yomi: 'せっけん' }, { text: '洗剤', yomi: 'せんざい' },
  { text: 'タオル', yomi: 'たおる' }, { text: '傘', yomi: 'かさ' }, { text: '鍵', yomi: 'かぎ' },
  { text: '窓', yomi: 'まど' }, { text: '扉', yomi: 'とびら' }, { text: '畳', yomi: 'たたみ' },
  { text: '障子', yomi: 'しょうじ' }, { text: '押し入れ', yomi: 'おしいれ' }, { text: '電話', yomi: 'でんわ' },
  { text: '扇風機', yomi: 'せんぷうき' }, { text: '暖房', yomi: 'だんぼう' }, { text: '冷房', yomi: 'れいぼう' },
  { text: 'こたつ', yomi: 'こたつ' }, { text: '電球', yomi: 'でんきゅう' }, { text: '食卓', yomi: 'しょくたく' },
  { text: '花瓶', yomi: 'かびん' }, { text: '郵便', yomi: 'ゆうびん' }, { text: '新聞', yomi: 'しんぶん' },
  { text: '手帳', yomi: 'てちょう' }, { text: '財布', yomi: 'さいふ' }, { text: '眼鏡', yomi: 'めがね' },
  { text: '手袋', yomi: 'てぶくろ' }, { text: '洋服', yomi: 'ようふく' }, { text: '着物', yomi: 'きもの' },
  { text: '浴衣', yomi: 'ゆかた' }, { text: '長靴', yomi: 'ながぐつ' }, { text: '運動靴', yomi: 'うんどうぐつ' },
  { text: 'ベッド', yomi: 'べっど' },
  // 食べ物
  { text: 'りんご', yomi: 'りんご' }, { text: 'みかん', yomi: 'みかん' }, { text: 'いちご', yomi: 'いちご' },
  { text: 'すいか', yomi: 'すいか' }, { text: 'ぶどう', yomi: 'ぶどう' }, { text: '桃', yomi: 'もも' },
  { text: '梨', yomi: 'なし' }, { text: '柿', yomi: 'かき' }, { text: '納豆', yomi: 'なっとう' },
  { text: '味噌汁', yomi: 'みそしる' }, { text: '豆腐', yomi: 'とうふ' }, { text: '卵', yomi: 'たまご' },
  { text: '牛乳', yomi: 'ぎゅうにゅう' }, { text: 'ごはん', yomi: 'ごはん' }, { text: '寿司', yomi: 'すし' },
  { text: 'そば', yomi: 'そば' }, { text: 'うどん', yomi: 'うどん' }, { text: '餃子', yomi: 'ぎょうざ' },
  { text: '唐揚げ', yomi: 'からあげ' }, { text: '卵焼き', yomi: 'たまごやき' }, { text: '焼き魚', yomi: 'やきざかな' },
  { text: '刺身', yomi: 'さしみ' }, { text: '漬物', yomi: 'つけもの' }, { text: 'せんべい', yomi: 'せんべい' },
  { text: '団子', yomi: 'だんご' }, { text: 'まんじゅう', yomi: 'まんじゅう' }, { text: 'あめ', yomi: 'あめ' },
  { text: 'きゅうり', yomi: 'きゅうり' }, { text: 'なす', yomi: 'なす' }, { text: '大根', yomi: 'だいこん' },
  { text: 'たまねぎ', yomi: 'たまねぎ' }, { text: 'かぼちゃ', yomi: 'かぼちゃ' }, { text: 'さつまいも', yomi: 'さつまいも' },
  { text: 'じゃがいも', yomi: 'じゃがいも' }, { text: 'おにぎり', yomi: 'おにぎり' }, { text: '食パン', yomi: 'しょくぱん' },
  { text: 'サンドイッチ', yomi: 'さんどいっち' }, { text: 'ハムエッグ', yomi: 'はむえっぐ' }, { text: 'お弁当', yomi: 'おべんとう' },
  { text: '朝ごはん', yomi: 'あさごはん' }, { text: 'おやつ', yomi: 'おやつ' },
  // のりものと町の場所
  { text: '電車', yomi: 'でんしゃ' }, { text: '新幹線', yomi: 'しんかんせん' }, { text: '飛行機', yomi: 'ひこうき' },
  { text: '自転車', yomi: 'じてんしゃ' }, { text: '救急車', yomi: 'きゅうきゅうしゃ' }, { text: '消防車', yomi: 'しょうぼうしゃ' },
  { text: '自動車', yomi: 'じどうしゃ' }, { text: '汽車', yomi: 'きしゃ' }, { text: '船', yomi: 'ふね' },
  { text: 'バス', yomi: 'ばす' }, { text: '地下鉄', yomi: 'ちかてつ' }, { text: '信号', yomi: 'しんごう' },
  { text: '横断歩道', yomi: 'おうだんほどう' }, { text: '駅', yomi: 'えき' }, { text: '空港', yomi: 'くうこう' },
  { text: '港', yomi: 'みなと' }, { text: '踏切', yomi: 'ふみきり' }, { text: '郵便局', yomi: 'ゆうびんきょく' },
  { text: '病院', yomi: 'びょういん' }, { text: '公園', yomi: 'こうえん' }, { text: '交番', yomi: 'こうばん' },
  { text: '消防署', yomi: 'しょうぼうしょ' }, { text: '本屋', yomi: 'ほんや' }, { text: '八百屋', yomi: 'やおや' },
  { text: '魚屋', yomi: 'さかなや' }, { text: '花屋', yomi: 'はなや' }, { text: '銀行', yomi: 'ぎんこう' },
  { text: '市役所', yomi: 'しやくしょ' }, { text: '神社', yomi: 'じんじゃ' }, { text: 'お寺', yomi: 'おてら' },
  { text: '商店街', yomi: 'しょうてんがい' }, { text: '遊園地', yomi: 'ゆうえんち' }, { text: '水族館', yomi: 'すいぞくかん' },
  { text: '映画館', yomi: 'えいがかん' }, { text: '博物館', yomi: 'はくぶつかん' }, { text: '美術館', yomi: 'びじゅつかん' },
  { text: '交差点', yomi: 'こうさてん' }, { text: '歩道橋', yomi: 'ほどうきょう' }, { text: 'コンビニ', yomi: 'こんびに' },
  // 生き物・自然・体
  { text: '狐', yomi: 'きつね' }, { text: '狸', yomi: 'たぬき' }, { text: '熊', yomi: 'くま' },
  { text: '鹿', yomi: 'しか' }, { text: '猿', yomi: 'さる' }, { text: '馬', yomi: 'うま' },
  { text: '牛', yomi: 'うし' }, { text: '羊', yomi: 'ひつじ' }, { text: 'にわとり', yomi: 'にわとり' },
  { text: '亀', yomi: 'かめ' }, { text: 'かえる', yomi: 'かえる' }, { text: 'へび', yomi: 'へび' },
  { text: 'くじら', yomi: 'くじら' }, { text: 'イルカ', yomi: 'いるか' }, { text: 'ちょうちょ', yomi: 'ちょうちょ' },
  { text: 'とんぼ', yomi: 'とんぼ' }, { text: 'せみ', yomi: 'せみ' }, { text: 'あり', yomi: 'あり' },
  { text: 'みつばち', yomi: 'みつばち' }, { text: 'ひまわり', yomi: 'ひまわり' }, { text: '桜', yomi: 'さくら' },
  { text: '朝顔', yomi: 'あさがお' }, { text: '虹', yomi: 'にじ' }, { text: '雲', yomi: 'くも' },
  { text: '雷', yomi: 'かみなり' }, { text: '台風', yomi: 'たいふう' }, { text: '地震', yomi: 'じしん' },
  { text: '津波', yomi: 'つなみ' }, { text: '火山', yomi: 'かざん' }, { text: '森林', yomi: 'しんりん' },
  { text: '湖', yomi: 'みずうみ' }, { text: '砂漠', yomi: 'さばく' }, { text: '滝', yomi: 'たき' },
  { text: '岩', yomi: 'いわ' }, { text: '頭', yomi: 'あたま' }, { text: '指', yomi: 'ゆび' },
  { text: '爪', yomi: 'つめ' }, { text: '背中', yomi: 'せなか' }, { text: '肩', yomi: 'かた' },
  { text: '膝', yomi: 'ひざ' }, { text: '手首', yomi: 'てくび' }, { text: '唇', yomi: 'くちびる' },
  { text: '水泳', yomi: 'すいえい' },
  // 都道府県（北海道・沖縄は上にある）と日本の山
  { text: '青森', yomi: 'あおもり' }, { text: '岩手', yomi: 'いわて' }, { text: '宮城', yomi: 'みやぎ' },
  { text: '秋田', yomi: 'あきた' }, { text: '山形', yomi: 'やまがた' }, { text: '福島', yomi: 'ふくしま' },
  { text: '茨城', yomi: 'いばらき' }, { text: '栃木', yomi: 'とちぎ' }, { text: '群馬', yomi: 'ぐんま' },
  { text: '埼玉', yomi: 'さいたま' }, { text: '千葉', yomi: 'ちば' }, { text: '東京', yomi: 'とうきょう' },
  { text: '神奈川', yomi: 'かながわ' }, { text: '新潟', yomi: 'にいがた' }, { text: '富山', yomi: 'とやま' },
  { text: '石川', yomi: 'いしかわ' }, { text: '福井', yomi: 'ふくい' }, { text: '山梨', yomi: 'やまなし' },
  { text: '長野', yomi: 'ながの' }, { text: '岐阜', yomi: 'ぎふ' }, { text: '静岡', yomi: 'しずおか' },
  { text: '愛知', yomi: 'あいち' }, { text: '三重', yomi: 'みえ' }, { text: '滋賀', yomi: 'しが' },
  { text: '京都', yomi: 'きょうと' }, { text: '大阪', yomi: 'おおさか' }, { text: '兵庫', yomi: 'ひょうご' },
  { text: '奈良', yomi: 'なら' }, { text: '和歌山', yomi: 'わかやま' }, { text: '鳥取', yomi: 'とっとり' },
  { text: '島根', yomi: 'しまね' }, { text: '岡山', yomi: 'おかやま' }, { text: '広島', yomi: 'ひろしま' },
  { text: '山口', yomi: 'やまぐち' }, { text: '徳島', yomi: 'とくしま' }, { text: '香川', yomi: 'かがわ' },
  { text: '愛媛', yomi: 'えひめ' }, { text: '高知', yomi: 'こうち' }, { text: '福岡', yomi: 'ふくおか' },
  { text: '佐賀', yomi: 'さが' }, { text: '長崎', yomi: 'ながさき' }, { text: '熊本', yomi: 'くまもと' },
  { text: '大分', yomi: 'おおいた' }, { text: '宮崎', yomi: 'みやざき' }, { text: '鹿児島', yomi: 'かごしま' },
  { text: '富士山', yomi: 'ふじさん' },
  // ここから下も、あとから足したお題（家電・文房具・日用品・ホームセンター・子供の道具・スポーツ・理科・天気・社会）
  // 家電・機械
  { text: 'エアコン', yomi: 'えあこん' }, { text: '電子レンジ', yomi: 'でんしれんじ' }, { text: '食洗機', yomi: 'しょくせんき' },
  { text: '加湿器', yomi: 'かしつき' }, { text: '除湿機', yomi: 'じょしつき' }, { text: 'ストーブ', yomi: 'すとうぶ' },
  { text: '電気ポット', yomi: 'でんきぽっと' }, { text: '電気ケトル', yomi: 'でんきけとる' }, { text: 'ヘアアイロン', yomi: 'へあいろん' },
  { text: 'パソコン', yomi: 'ぱそこん' }, { text: 'タブレット', yomi: 'たぶれっと' }, { text: 'スマホ', yomi: 'すまほ' },
  { text: '携帯電話', yomi: 'けいたいでんわ' }, { text: 'ラジオ', yomi: 'らじお' }, { text: 'リモコン', yomi: 'りもこん' },
  { text: 'コンセント', yomi: 'こんせんと' }, { text: 'プラグ', yomi: 'ぷらぐ' }, { text: '乾電池', yomi: 'かんでんち' },
  { text: '充電器', yomi: 'じゅうでんき' }, { text: '電源', yomi: 'でんげん' }, { text: '照明', yomi: 'しょうめい' },
  { text: 'スイッチ', yomi: 'すいっち' }, { text: '体温計', yomi: 'たいおんけい' }, { text: '体重計', yomi: 'たいじゅうけい' },
  { text: '目覚まし時計', yomi: 'めざましどけい' }, { text: 'ロボット', yomi: 'ろぼっと' }, { text: '洗濯バサミ', yomi: 'せんたくばさみ' },
  { text: '電子辞書', yomi: 'でんしじしょ' }, { text: 'カメラ', yomi: 'かめら' }, { text: 'マウス', yomi: 'まうす' },
  { text: 'イヤホン', yomi: 'いやほん' }, { text: 'マイク', yomi: 'まいく' }, { text: '電気毛布', yomi: 'でんきもうふ' },
  { text: '電気代', yomi: 'でんきだい' }, { text: '洗濯', yomi: 'せんたく' },
  // 文房具
  { text: 'ペン', yomi: 'ぺん' }, { text: '万年筆', yomi: 'まんねんひつ' }, { text: '筆ペン', yomi: 'ふでぺん' },
  { text: '蛍光ペン', yomi: 'けいこうぺん' }, { text: '油性ペン', yomi: 'ゆせいぺん' }, { text: 'マジック', yomi: 'まじっく' },
  { text: 'クレヨン', yomi: 'くれよん' }, { text: '絵筆', yomi: 'えふで' }, { text: 'パレット', yomi: 'ぱれっと' },
  { text: '修正液', yomi: 'しゅうせいえき' }, { text: 'ホッチキス', yomi: 'ほっちきす' }, { text: 'クリップ', yomi: 'くりっぷ' },
  { text: '画鋲', yomi: 'がびょう' }, { text: '押しピン', yomi: 'おしぴん' }, { text: '輪ゴム', yomi: 'わごむ' },
  { text: '接着剤', yomi: 'せっちゃくざい' }, { text: '彫刻刀', yomi: 'ちょうこくとう' }, { text: '封筒', yomi: 'ふうとう' },
  { text: '便箋', yomi: 'びんせん' }, { text: '葉書', yomi: 'はがき' }, { text: '切手', yomi: 'きって' },
  { text: '印鑑', yomi: 'いんかん' }, { text: '朱肉', yomi: 'しゅにく' }, { text: '名札', yomi: 'なふだ' },
  { text: 'メモ帳', yomi: 'めもちょう' }, { text: '原稿用紙', yomi: 'げんこうようし' }, { text: '折り紙', yomi: 'おりがみ' },
  { text: '色紙', yomi: 'いろがみ' }, { text: '半紙', yomi: 'はんし' }, { text: '習字', yomi: 'しゅうじ' },
  { text: '墨', yomi: 'すみ' }, { text: '文鎮', yomi: 'ぶんちん' }, 
  { text: 'スタンプ', yomi: 'すたんぷ' }, { text: '万能ばさみ', yomi: 'ばんのうばさみ' }, { text: '消しカス', yomi: 'けしかす' },
  { text: '鉛筆立て', yomi: 'えんぴつたて' },
  // 日用品
  { text: 'リンス', yomi: 'りんす' }, { text: 'ハンカチ', yomi: 'はんかち' }, { text: 'ハンドタオル', yomi: 'はんどたおる' },
  { text: 'トイレ', yomi: 'といれ' }, { text: '洗面器', yomi: 'せんめんき' }, { text: '柔軟剤', yomi: 'じゅうなんざい' },
  { text: '漂白剤', yomi: 'ひょうはくざい' }, { text: 'スポンジ', yomi: 'すぽんじ' }, { text: 'たわし', yomi: 'たわし' },
  { text: 'ふきん', yomi: 'ふきん' }, { text: 'ゴミ袋', yomi: 'ごみぶくろ' }, { text: 'ごみ箱', yomi: 'ごみばこ' },
  { text: 'レジ袋', yomi: 'れじぶくろ' }, { text: '割り箸', yomi: 'わりばし' }, { text: '爪楊枝', yomi: 'つまようじ' },
  { text: '綿棒', yomi: 'めんぼう' }, { text: '絆創膏', yomi: 'ばんそうこう' }, { text: '湿布', yomi: 'しっぷ' },
  { text: '薬', yomi: 'くすり' }, { text: '目薬', yomi: 'めぐすり' }, { text: 'マスク', yomi: 'ますく' },
  { text: '日焼け止め', yomi: 'ひやけどめ' }, { text: '虫よけ', yomi: 'むしよけ' }, { text: '蚊取り線香', yomi: 'かとりせんこう' },
  { text: '殺虫剤', yomi: 'さっちゅうざい' }, { text: '物干し', yomi: 'ものほし' }, { text: '鏡', yomi: 'かがみ' },
  { text: '櫛', yomi: 'くし' }, { text: 'ヘアゴム', yomi: 'へあごむ' }, { text: '髪留め', yomi: 'かみどめ' },
  { text: '爪切り', yomi: 'つめきり' }, { text: '耳かき', yomi: 'みみかき' }, { text: '毛抜き', yomi: 'けぬき' },
  { text: '裁縫箱', yomi: 'さいほうばこ' }, { text: '針', yomi: 'はり' }, { text: '糸', yomi: 'いと' },
  { text: 'ボタン', yomi: 'ぼたん' }, { text: 'チャック', yomi: 'ちゃっく' }, { text: '安全ピン', yomi: 'あんぜんぴん' },
  { text: '靴べら', yomi: 'くつべら' }, { text: '傘立て', yomi: 'かさたて' }, { text: '買い物かご', yomi: 'かいものかご' },
  { text: '定期券', yomi: 'ていきけん' }, { text: '切符', yomi: 'きっぷ' }, { text: '小銭', yomi: 'こぜに' },
  { text: 'お札', yomi: 'おさつ' }, { text: '硬貨', yomi: 'こうか' }, { text: '貯金箱', yomi: 'ちょきんばこ' },
  { text: 'マッチ', yomi: 'まっち' }, { text: 'ろうそく', yomi: 'ろうそく' }, { text: '弁当箱', yomi: 'べんとうばこ' },
  { text: '保冷剤', yomi: 'ほれいざい' }, { text: 'ラップ', yomi: 'らっぷ' }, { text: 'アルミホイル', yomi: 'あるみほいる' },
  { text: 'エプロン', yomi: 'えぷろん' },
  // ホームセンターにありそうなもの
  { text: '金づち', yomi: 'かなづち' }, { text: '釘', yomi: 'くぎ' }, { text: 'ねじ', yomi: 'ねじ' },
  { text: 'ねじ回し', yomi: 'ねじまわし' }, { text: 'レンチ', yomi: 'れんち' }, { text: 'ペンチ', yomi: 'ぺんち' },
  { text: 'のこぎり', yomi: 'のこぎり' }, { text: 'かんな', yomi: 'かんな' }, { text: '脚立', yomi: 'きゃたつ' },
  { text: 'はしご', yomi: 'はしご' }, { text: '軍手', yomi: 'ぐんて' }, { text: '紐', yomi: 'ひも' },
  { text: '針金', yomi: 'はりがね' }, { text: '結束バンド', yomi: 'けっそくばんど' }, { text: 'ペンキ', yomi: 'ぺんき' },
  { text: '刷毛', yomi: 'はけ' }, { text: '塗料', yomi: 'とりょう' }, { text: 'ボンド', yomi: 'ぼんど' },
  { text: '材木', yomi: 'ざいもく' }, { text: '板', yomi: 'いた' }, { text: '角材', yomi: 'かくざい' },
  { text: '合板', yomi: 'ごうはん' }, { text: 'ベニヤ板', yomi: 'べにやいた' }, { text: '蝶番', yomi: 'ちょうつがい' },
  { text: '取っ手', yomi: 'とって' }, { text: '南京錠', yomi: 'なんきんじょう' }, { text: 'スコップ', yomi: 'すこっぷ' },
  { text: 'シャベル', yomi: 'しゃべる' }, { text: 'くわ', yomi: 'くわ' }, { text: '熊手', yomi: 'くまで' },
  { text: 'じょうろ', yomi: 'じょうろ' }, { text: '肥料', yomi: 'ひりょう' }, { text: '土', yomi: 'つち' },
  { text: '種', yomi: 'たね' }, { text: '苗', yomi: 'なえ' }, { text: '植木鉢', yomi: 'うえきばち' },
  { text: '鉢植え', yomi: 'はちうえ' }, { text: '花壇', yomi: 'かだん' }, { text: '園芸', yomi: 'えんげい' },
  { text: '竹ぼうき', yomi: 'たけぼうき' }, { text: '物置', yomi: 'ものおき' }, { text: '倉庫', yomi: 'そうこ' },
  { text: '工具箱', yomi: 'こうぐばこ' }, { text: '作業着', yomi: 'さぎょうぎ' }, { text: 'ヘルメット', yomi: 'へるめっと' },
  { text: '水道', yomi: 'すいどう' }, { text: '蛇口', yomi: 'じゃぐち' }, { text: '電線', yomi: 'でんせん' },
  { text: 'ビス', yomi: 'びす' }, { text: 'ボルト', yomi: 'ぼると' }, { text: 'ナット', yomi: 'なっと' },
  { text: 'スパナ', yomi: 'すぱな' }, { text: 'やすり', yomi: 'やすり' }, { text: '紙やすり', yomi: 'かみやすり' },
  { text: '巻き尺', yomi: 'まきじゃく' }, { text: 'バケツ', yomi: 'ばけつ' }, { text: 'モップ', yomi: 'もっぷ' },
  // 子供が使う道具・おもちゃ
  { text: 'バット', yomi: 'ばっと' }, { text: 'ラケット', yomi: 'らけっと' }, { text: 'シャトル', yomi: 'しゃとる' },
  { text: 'バドミントン', yomi: 'ばどみんとん' }, { text: 'ゴム跳び', yomi: 'ごむとび' }, { text: 'けん玉', yomi: 'けんだま' },
  { text: 'こま', yomi: 'こま' }, { text: 'たこ', yomi: 'たこ' }, { text: 'おはじき', yomi: 'おはじき' },
  { text: 'あやとり', yomi: 'あやとり' }, { text: 'かるた', yomi: 'かるた' }, { text: 'トランプ', yomi: 'とらんぷ' },
  { text: 'すごろく', yomi: 'すごろく' }, { text: '積み木', yomi: 'つみき' }, { text: 'ブロック', yomi: 'ぶろっく' },
  { text: 'パズル', yomi: 'ぱずる' }, { text: 'ぬいぐるみ', yomi: 'ぬいぐるみ' }, { text: '人形', yomi: 'にんぎょう' },
  { text: 'おままごと', yomi: 'おままごと' }, { text: '紙飛行機', yomi: 'かみひこうき' }, { text: 'しゃぼん玉', yomi: 'しゃぼんだま' },
  { text: '水鉄砲', yomi: 'みずでっぽう' }, { text: '虫かご', yomi: 'むしかご' }, { text: '虫取り網', yomi: 'むしとりあみ' },
  { text: '釣り竿', yomi: 'つりざお' }, { text: '笛', yomi: 'ふえ' }, { text: 'たいこ', yomi: 'たいこ' },
  { text: '鈴', yomi: 'すず' }, { text: '木琴', yomi: 'もっきん' }, { text: '鉄琴', yomi: 'てっきん' },
  { text: 'タンバリン', yomi: 'たんばりん' }, { text: 'カスタネット', yomi: 'かすたねっと' }, { text: 'トライアングル', yomi: 'とらいあんぐる' },
  { text: 'ピアニカ', yomi: 'ぴあにか' }, { text: '三輪車', yomi: 'さんりんしゃ' }, { text: '一輪車', yomi: 'いちりんしゃ' },
  { text: '補助輪', yomi: 'ほじょりん' }, { text: 'そり', yomi: 'そり' }, { text: '雪だるま', yomi: 'ゆきだるま' },
  { text: '双眼鏡', yomi: 'そうがんきょう' }, { text: '望遠鏡', yomi: 'ぼうえんきょう' }, { text: '図鑑', yomi: 'ずかん' },
  { text: '絵本', yomi: 'えほん' }, { text: '漫画', yomi: 'まんが' }, { text: '工作', yomi: 'こうさく' },
  { text: '粘土', yomi: 'ねんど' }, { text: '習字道具', yomi: 'しゅうじどうぐ' }, { text: '算数セット', yomi: 'さんすうせっと' },
  { text: '裁縫セット', yomi: 'さいほうせっと' }, { text: '防災頭巾', yomi: 'ぼうさいずきん' },
  // スポーツ
  { text: '野球', yomi: 'やきゅう' }, { text: '陸上', yomi: 'りくじょう' }, { text: '柔道', yomi: 'じゅうどう' },
  { text: '剣道', yomi: 'けんどう' }, { text: '相撲', yomi: 'すもう' }, { text: '体操', yomi: 'たいそう' },
  { text: '卓球', yomi: 'たっきゅう' }, { text: 'テニス', yomi: 'てにす' }, { text: 'ゴルフ', yomi: 'ごるふ' },
  { text: 'マラソン', yomi: 'まらそん' }, { text: 'ボクシング', yomi: 'ぼくしんぐ' }, { text: 'ダンス', yomi: 'だんす' },
  { text: 'ジョギング', yomi: 'じょぎんぐ' }, { text: '登山', yomi: 'とざん' }, { text: '球技', yomi: 'きゅうぎ' },
  { text: '徒競走', yomi: 'ときょうそう' }, { text: '騎馬戦', yomi: 'きばせん' }, { text: '綱引き', yomi: 'つなひき' },
  { text: '玉入れ', yomi: 'たまいれ' }, { text: '大縄跳び', yomi: 'おおなわとび' }, { text: '短距離', yomi: 'たんきょり' },
  { text: '長距離', yomi: 'ちょうきょり' }, { text: '走り幅跳び', yomi: 'はしりはばとび' }, { text: '高跳び', yomi: 'たかとび' },
  { text: '棒高跳び', yomi: 'ぼうたかとび' }, { text: '砲丸投げ', yomi: 'ほうがんなげ' }, { text: '審判', yomi: 'しんぱん' },
  { text: '選手', yomi: 'せんしゅ' }, { text: '監督', yomi: 'かんとく' }, { text: '応援', yomi: 'おうえん' },
  { text: '金メダル', yomi: 'きんめだる' }, { text: '優勝', yomi: 'ゆうしょう' }, { text: '試合', yomi: 'しあい' },
  { text: '予選', yomi: 'よせん' }, { text: '決勝', yomi: 'けっしょう' }, { text: '得点', yomi: 'とくてん' },
  { text: '反則', yomi: 'はんそく' }, { text: '延長戦', yomi: 'えんちょうせん' }, { text: '開会式', yomi: 'かいかいしき' },
  { text: '背番号', yomi: 'せばんごう' }, { text: 'ストライク', yomi: 'すとらいく' }, { text: 'パス', yomi: 'ぱす' },
  { text: 'ジャンプ', yomi: 'じゃんぷ' }, { text: 'ダッシュ', yomi: 'だっしゅ' }, { text: '敗北', yomi: 'はいぼく' },
  { text: '引き分け', yomi: 'ひきわけ' }, { text: '逆転', yomi: 'ぎゃくてん' }, { text: '同点', yomi: 'どうてん' },
  { text: 'ストレッチ', yomi: 'すとれっち' }, { text: '連勝', yomi: 'れんしょう' },
  // 理科
  { text: '光', yomi: 'ひかり' }, { text: '音', yomi: 'おと' }, { text: '熱', yomi: 'ねつ' },
  { text: '水蒸気', yomi: 'すいじょうき' }, { text: '蒸発', yomi: 'じょうはつ' }, { text: '沸騰', yomi: 'ふっとう' },
  { text: '氷', yomi: 'こおり' }, { text: '酸素', yomi: 'さんそ' }, { text: '水素', yomi: 'すいそ' },
  { text: '窒素', yomi: 'ちっそ' }, { text: '空気', yomi: 'くうき' }, { text: '水溶液', yomi: 'すいようえき' },
  { text: '食塩', yomi: 'しょくえん' }, { text: '砂糖', yomi: 'さとう' }, { text: '石灰水', yomi: 'せっかいすい' },
  { text: 'リトマス紙', yomi: 'りとますし' }, { text: '試験管', yomi: 'しけんかん' }, { text: 'フラスコ', yomi: 'ふらすこ' },
  { text: '観察', yomi: 'かんさつ' }, { text: '細胞', yomi: 'さいぼう' }, { text: '光合成', yomi: 'こうごうせい' },
  { text: '呼吸', yomi: 'こきゅう' }, { text: '消化', yomi: 'しょうか' }, { text: '血液', yomi: 'けつえき' },
  { text: '心臓', yomi: 'しんぞう' }, { text: '肺', yomi: 'はい' }, { text: '骨', yomi: 'ほね' },
  { text: '筋肉', yomi: 'きんにく' }, { text: '脳', yomi: 'のう' }, { text: '神経', yomi: 'しんけい' },
  { text: '種子', yomi: 'しゅし' }, { text: '発芽', yomi: 'はつが' }, { text: '花粉', yomi: 'かふん' },
  { text: '雄しべ', yomi: 'おしべ' }, { text: '雌しべ', yomi: 'めしべ' }, { text: '花びら', yomi: 'はなびら' },
  { text: '茎', yomi: 'くき' }, { text: '満月', yomi: 'まんげつ' },
  { text: '三日月', yomi: 'みかづき' }, { text: '日食', yomi: 'にっしょく' }, { text: '月食', yomi: 'げっしょく' },
  { text: '惑星', yomi: 'わくせい' }, { text: '恒星', yomi: 'こうせい' }, { text: '銀河', yomi: 'ぎんが' },
  { text: '宇宙', yomi: 'うちゅう' }, { text: '星座', yomi: 'せいざ' }, { text: '北極星', yomi: 'ほっきょくせい' },
  { text: '流れ星', yomi: 'ながれぼし' }, { text: '天の川', yomi: 'あまのがわ' }, { text: '水星', yomi: 'すいせい' },
  { text: '金星', yomi: 'きんせい' }, { text: '火星', yomi: 'かせい' }, { text: '木星', yomi: 'もくせい' },
  { text: '土星', yomi: 'どせい' }, { text: '天王星', yomi: 'てんのうせい' }, { text: '海王星', yomi: 'かいおうせい' },
  { text: '太陽系', yomi: 'たいようけい' }, { text: '重力', yomi: 'じゅうりょく' }, { text: '電流', yomi: 'でんりゅう' },
  { text: '電圧', yomi: 'でんあつ' }, { text: '回路', yomi: 'かいろ' }, { text: '豆電球', yomi: 'まめでんきゅう' },
  { text: '方位磁針', yomi: 'ほういじしん' }, { text: '化石', yomi: 'かせき' }, { text: '地層', yomi: 'ちそう' },
  { text: '岩石', yomi: 'がんせき' }, { text: '鉱物', yomi: 'こうぶつ' }, { text: 'てこ', yomi: 'てこ' },
  // 天気
  { text: '気温', yomi: 'きおん' }, { text: '湿度', yomi: 'しつど' }, { text: '気圧', yomi: 'きあつ' },
  { text: '前線', yomi: 'ぜんせん' }, { text: '梅雨', yomi: 'つゆ' }, { text: '積乱雲', yomi: 'せきらんうん' },
  { text: '入道雲', yomi: 'にゅうどうぐも' }, { text: '天気予報', yomi: 'てんきよほう' }, { text: '快晴', yomi: 'かいせい' },
  { text: '曇り', yomi: 'くもり' }, { text: '晴れ', yomi: 'はれ' }, { text: '霧', yomi: 'きり' },
  { text: '霜', yomi: 'しも' }, { text: 'あられ', yomi: 'あられ' }, { text: '嵐', yomi: 'あらし' },
  { text: '突風', yomi: 'とっぷう' }, { text: '暴風', yomi: 'ぼうふう' }, { text: '大雨', yomi: 'おおあめ' },
  { text: '大雪', yomi: 'おおゆき' }, { text: '猛暑', yomi: 'もうしょ' }, { text: '気象', yomi: 'きしょう' },
  { text: '洪水', yomi: 'こうずい' }, { text: '竜巻', yomi: 'たつまき' }, { text: '稲妻', yomi: 'いなずま' },
  { text: '朝焼け', yomi: 'あさやけ' }, { text: '夕焼け', yomi: 'ゆうやけ' }, { text: '雨雲', yomi: 'あまぐも' },
  { text: '雷雨', yomi: 'らいう' }, { text: '吹雪', yomi: 'ふぶき' }, { text: '夕立', yomi: 'ゆうだち' },
  { text: '小雨', yomi: 'こさめ' }, { text: '秋晴れ', yomi: 'あきばれ' }, { text: '日向', yomi: 'ひなた' },
  { text: '日陰', yomi: 'ひかげ' },
  // 社会
  { text: '日本地図', yomi: 'にほんちず' }, { text: '都道府県', yomi: 'とどうふけん' }, { text: '地方', yomi: 'ちほう' },
  { text: '東北', yomi: 'とうほく' }, { text: '関東', yomi: 'かんとう' }, { text: '近畿', yomi: 'きんき' },
  { text: '九州', yomi: 'きゅうしゅう' }, { text: '四国', yomi: 'しこく' }, { text: '本州', yomi: 'ほんしゅう' },
  { text: '山脈', yomi: 'さんみゃく' }, { text: '平野', yomi: 'へいや' }, { text: '盆地', yomi: 'ぼんち' },
  { text: '半島', yomi: 'はんとう' }, { text: '島', yomi: 'しま' }, { text: '列島', yomi: 'れっとう' },
  { text: '海岸', yomi: 'かいがん' }, { text: '利根川', yomi: 'とねがわ' }, { text: '信濃川', yomi: 'しなのがわ' },
  { text: '琵琶湖', yomi: 'びわこ' }, { text: '瀬戸内海', yomi: 'せとないかい' }, { text: '太平洋', yomi: 'たいへいよう' },
  { text: '日本海', yomi: 'にほんかい' }, { text: '大西洋', yomi: 'たいせいよう' }, { text: '赤道', yomi: 'せきどう' },
  { text: '緯度', yomi: 'いど' }, { text: '経度', yomi: 'けいど' }, { text: '北極', yomi: 'ほっきょく' },
  { text: '南極', yomi: 'なんきょく' }, { text: '大陸', yomi: 'たいりく' }, { text: '世界地図', yomi: 'せかいちず' },
  { text: '国旗', yomi: 'こっき' }, { text: '首都', yomi: 'しゅと' }, { text: '人口', yomi: 'じんこう' },
  { text: '農業', yomi: 'のうぎょう' }, { text: '漁業', yomi: 'ぎょぎょう' }, { text: '工業', yomi: 'こうぎょう' },
  { text: '工場', yomi: 'こうじょう' }, { text: '米作り', yomi: 'こめづくり' }, { text: '畑', yomi: 'はたけ' },
  { text: '田んぼ', yomi: 'たんぼ' }, { text: '果樹園', yomi: 'かじゅえん' }, { text: '牧場', yomi: 'ぼくじょう' },
  { text: '貿易', yomi: 'ぼうえき' }, { text: '輸出', yomi: 'ゆしゅつ' }, { text: '輸入', yomi: 'ゆにゅう' },
  { text: '石油', yomi: 'せきゆ' }, { text: '電力', yomi: 'でんりょく' }, { text: '水力', yomi: 'すいりょく' },
  { text: '環境', yomi: 'かんきょう' }, { text: '資源', yomi: 'しげん' }, { text: '歴史', yomi: 'れきし' },
  { text: '縄文', yomi: 'じょうもん' }, { text: '弥生', yomi: 'やよい' }, { text: '古墳', yomi: 'こふん' },
  { text: '貴族', yomi: 'きぞく' }, { text: '武士', yomi: 'ぶし' }, { text: '侍', yomi: 'さむらい' },
  { text: '将軍', yomi: 'しょうぐん' }, { text: '大名', yomi: 'だいみょう' }, { text: '城下町', yomi: 'じょうかまち' },
  { text: '織田信長', yomi: 'おだのぶなが' }, { text: '卑弥呼', yomi: 'ひみこ' }, { text: '鎌倉', yomi: 'かまくら' },
  { text: '室町', yomi: 'むろまち' }, { text: '江戸', yomi: 'えど' }, { text: '明治', yomi: 'めいじ' },
  { text: '大正', yomi: 'たいしょう' }, { text: '昭和', yomi: 'しょうわ' }, { text: '平成', yomi: 'へいせい' },
  { text: '令和', yomi: 'れいわ' }, { text: '憲法', yomi: 'けんぽう' }, { text: '国会', yomi: 'こっかい' },
  { text: '内閣', yomi: 'ないかく' }, { text: '裁判', yomi: 'さいばん' }, { text: '選挙', yomi: 'せんきょ' },
  { text: '税金', yomi: 'ぜいきん' }, { text: '法律', yomi: 'ほうりつ' }, { text: '市町村', yomi: 'しちょうそん' },
  { text: '県庁', yomi: 'けんちょう' }, { text: '知事', yomi: 'ちじ' }, { text: '市長', yomi: 'しちょう' },
  { text: '議員', yomi: 'ぎいん' }, { text: '総理大臣', yomi: 'そうりだいじん' }, { text: '天皇', yomi: 'てんのう' },
  { text: '国民', yomi: 'こくみん' }, { text: '戦争', yomi: 'せんそう' }, { text: '世界遺産', yomi: 'せかいいさん' },
  { text: '国連', yomi: 'こくれん' }, { text: '地図記号', yomi: 'ちずきごう' }, { text: '消防', yomi: 'しょうぼう' },
  { text: '警察', yomi: 'けいさつ' }, { text: '救急', yomi: 'きゅうきゅう' }, { text: '防災', yomi: 'ぼうさい' },
  { text: '下水道', yomi: 'げすいどう' }, { text: 'ごみ', yomi: 'ごみ' },
  // さらに足したお題（のりもの・気象・季節）
  // のりもの・交通
  { text: '路面電車', yomi: 'ろめんでんしゃ' }, { text: '特急', yomi: 'とっきゅう' }, { text: '急行', yomi: 'きゅうこう' },
  { text: '貨物列車', yomi: 'かもつれっしゃ' }, { text: '機関車', yomi: 'きかんしゃ' }, { text: '気球', yomi: 'ききゅう' },
  { text: '飛行船', yomi: 'ひこうせん' }, { text: '潜水艦', yomi: 'せんすいかん' }, { text: '軍艦', yomi: 'ぐんかん' },
  { text: '客船', yomi: 'きゃくせん' }, { text: '漁船', yomi: 'ぎょせん' }, { text: '貨物船', yomi: 'かもつせん' },
  { text: '渡し船', yomi: 'わたしぶね' }, { text: 'ヨット', yomi: 'よっと' }, { text: '小舟', yomi: 'こぶね' },
  { text: 'いかだ', yomi: 'いかだ' }, { text: '白バイ', yomi: 'しろばい' }, { text: 'トラック', yomi: 'とらっく' },
  { text: '軽自動車', yomi: 'けいじどうしゃ' }, { text: '乗用車', yomi: 'じょうようしゃ' }, { text: '人力車', yomi: 'じんりきしゃ' },
  { text: '馬車', yomi: 'ばしゃ' }, { text: '荷車', yomi: 'にぐるま' }, { text: '乳母車', yomi: 'うばぐるま' },
  { text: '車椅子', yomi: 'くるまいす' }, { text: 'バイク', yomi: 'ばいく' }, { text: '原付', yomi: 'げんつき' },
  { text: '路線バス', yomi: 'ろせんばす' }, { text: '観光バス', yomi: 'かんこうばす' }, { text: '遊覧船', yomi: 'ゆうらんせん' },
  { text: '改札', yomi: 'かいさつ' }, { text: '運転手', yomi: 'うんてんしゅ' }, { text: '車掌', yomi: 'しゃしょう' },
  { text: '運賃', yomi: 'うんちん' }, { text: '乗客', yomi: 'じょうきゃく' }, { text: '時刻表', yomi: 'じこくひょう' },
  { text: '発車', yomi: 'はっしゃ' }, { text: '到着', yomi: 'とうちゃく' }, { text: '満員', yomi: 'まんいん' },
  { text: '終点', yomi: 'しゅうてん' }, { text: '乗り換え', yomi: 'のりかえ' }, { text: '線路', yomi: 'せんろ' },
  { text: '国道', yomi: 'こくどう' }, { text: '歩道', yomi: 'ほどう' }, { text: '車道', yomi: 'しゃどう' },
  { text: '滑走路', yomi: 'かっそうろ' }, { text: '操縦士', yomi: 'そうじゅうし' }, { text: '船長', yomi: 'せんちょう' },
  { text: '汽笛', yomi: 'きてき' }, { text: '運転', yomi: 'うんてん' }, { text: '免許', yomi: 'めんきょ' },
  { text: '渋滞', yomi: 'じゅうたい' }, { text: '事故', yomi: 'じこ' }, { text: 'タイヤ', yomi: 'たいや' },
  { text: 'ハンドル', yomi: 'はんどる' }, { text: 'エンジン', yomi: 'えんじん' }, { text: 'ガソリン', yomi: 'がそりん' },
  { text: '燃料', yomi: 'ねんりょう' }, { text: '車輪', yomi: 'しゃりん' }, { text: '荷台', yomi: 'にだい' },
  { text: '運転席', yomi: 'うんてんせき' },
  // 気象
  { text: '気象台', yomi: 'きしょうだい' }, { text: '観測', yomi: 'かんそく' }, { text: '降水量', yomi: 'こうすいりょう' },
  { text: '最高気温', yomi: 'さいこうきおん' }, { text: '最低気温', yomi: 'さいていきおん' }, { text: '平年', yomi: 'へいねん' },
  { text: '温暖化', yomi: 'おんだんか' }, { text: '寒波', yomi: 'かんぱ' }, { text: '熱波', yomi: 'ねっぱ' },
  { text: '熱帯夜', yomi: 'ねったいや' }, { text: '猛暑日', yomi: 'もうしょび' }, { text: '真夏日', yomi: 'まなつび' },
  { text: '冬日', yomi: 'ふゆび' }, { text: '低気圧', yomi: 'ていきあつ' }, { text: '高気圧', yomi: 'こうきあつ' },
  { text: '風速', yomi: 'ふうそく' }, { text: '風向き', yomi: 'かぜむき' }, { text: '強風', yomi: 'きょうふう' },
  { text: '北風', yomi: 'きたかぜ' }, { text: '南風', yomi: 'みなみかぜ' }, { text: '西風', yomi: 'にしかぜ' },
  { text: '東風', yomi: 'こち' }, { text: 'そよ風', yomi: 'そよかぜ' }, { text: '季節風', yomi: 'きせつふう' },
  { text: '偏西風', yomi: 'へんせいふう' }, { text: '暴風雨', yomi: 'ぼうふうう' }, { text: '豪雨', yomi: 'ごうう' },
  { text: '長雨', yomi: 'ながあめ' }, { text: '通り雨', yomi: 'とおりあめ' }, { text: '霧雨', yomi: 'きりさめ' },
  { text: 'にわか雨', yomi: 'にわかあめ' }, { text: '雨宿り', yomi: 'あまやどり' }, { text: '雷鳴', yomi: 'らいめい' },
  { text: '落雷', yomi: 'らくらい' }, { text: '雹', yomi: 'ひょう' }, { text: '雪崩', yomi: 'なだれ' },
  { text: '積雪', yomi: 'せきせつ' }, { text: '氷点下', yomi: 'ひょうてんか' }, { text: '結露', yomi: 'けつろ' },
  { text: '霜柱', yomi: 'しもばしら' }, { text: '濃霧', yomi: 'のうむ' }, { text: '黄砂', yomi: 'こうさ' },
  { text: '花粉症', yomi: 'かふんしょう' }, { text: '高潮', yomi: 'たかしお' }, { text: '警報', yomi: 'けいほう' },
  { text: '注意報', yomi: 'ちゅういほう' }, { text: '予報士', yomi: 'よほうし' }, { text: '天気図', yomi: 'てんきず' },
  { text: '雲量', yomi: 'うんりょう' }, { text: '巻雲', yomi: 'けんうん' }, { text: '層雲', yomi: 'そううん' },
  { text: '乱層雲', yomi: 'らんそううん' }, { text: '雨量', yomi: 'うりょう' }, { text: '日射し', yomi: 'ひざし' },
  { text: '日照り', yomi: 'ひでり' }, { text: '蒸し暑い', yomi: 'むしあつい' }, { text: '肌寒い', yomi: 'はださむい' },
  { text: '暖かい', yomi: 'あたたかい' }, { text: '涼しい', yomi: 'すずしい' }, { text: '寒い', yomi: 'さむい' },
  { text: '暑い', yomi: 'あつい' }, { text: '湿気', yomi: 'しっけ' }, { text: '乾燥', yomi: 'かんそう' },
  // 季節
  { text: '初春', yomi: 'はつはる' }, { text: '早春', yomi: 'そうしゅん' }, { text: '春分', yomi: 'しゅんぶん' },
  { text: '夏至', yomi: 'げし' }, { text: '秋分', yomi: 'しゅうぶん' }, { text: '冬至', yomi: 'とうじ' },
  { text: '立春', yomi: 'りっしゅん' }, { text: '立夏', yomi: 'りっか' }, { text: '立秋', yomi: 'りっしゅう' },
  { text: '立冬', yomi: 'りっとう' }, { text: '節分', yomi: 'せつぶん' }, { text: '豆まき', yomi: 'まめまき' },
  { text: '桃の節句', yomi: 'もものせっく' }, { text: 'ひな祭り', yomi: 'ひなまつり' }, { text: 'こいのぼり', yomi: 'こいのぼり' },
  { text: '七夕', yomi: 'たなばた' }, { text: '短冊', yomi: 'たんざく' }, { text: '花見', yomi: 'はなみ' },
  { text: '桜吹雪', yomi: 'さくらふぶき' }, { text: '入学', yomi: 'にゅうがく' }, { text: '新学期', yomi: 'しんがっき' },
  { text: '衣替え', yomi: 'ころもがえ' }, { text: '梅雨入り', yomi: 'つゆいり' }, { text: '夏休み', yomi: 'なつやすみ' },
  { text: '海水浴', yomi: 'かいすいよく' }, { text: '花火', yomi: 'はなび' }, { text: '盆踊り', yomi: 'ぼんおどり' },
  { text: 'お盆', yomi: 'おぼん' }, { text: '夏祭り', yomi: 'なつまつり' }, { text: '蛍狩り', yomi: 'ほたるがり' },
  { text: '風鈴', yomi: 'ふうりん' }, { text: '扇子', yomi: 'せんす' }, { text: 'うちわ', yomi: 'うちわ' },
  { text: 'かき氷', yomi: 'かきごおり' }, { text: '麦茶', yomi: 'むぎちゃ' }, { text: '蝉時雨', yomi: 'せみしぐれ' },
  { text: '夕涼み', yomi: 'ゆうすずみ' }, { text: '秋祭り', yomi: 'あきまつり' }, { text: '紅葉', yomi: 'こうよう' },
  { text: '落ち葉', yomi: 'おちば' }, { text: '銀杏', yomi: 'いちょう' }, { text: '栗', yomi: 'くり' },
  { text: '松茸', yomi: 'まつたけ' }, { text: '秋刀魚', yomi: 'さんま' }, { text: '新米', yomi: 'しんまい' },
  { text: '月見', yomi: 'つきみ' }, { text: '十五夜', yomi: 'じゅうごや' }, { text: 'すすき', yomi: 'すすき' },
  { text: 'コスモス', yomi: 'こすもす' }, { text: '彼岸花', yomi: 'ひがんばな' }, { text: '読書の秋', yomi: 'どくしょのあき' },
  { text: '木枯らし', yomi: 'こがらし' }, { text: '初雪', yomi: 'はつゆき' }, { text: '雪合戦', yomi: 'ゆきがっせん' },
  { text: '雪景色', yomi: 'ゆきげしき' }, { text: 'かまくら', yomi: 'かまくら' }, { text: '冬休み', yomi: 'ふゆやすみ' },
  { text: '年末', yomi: 'ねんまつ' }, { text: '大掃除', yomi: 'おおそうじ' }, { text: '大みそか', yomi: 'おおみそか' },
  { text: '除夜の鐘', yomi: 'じょやのかね' }, { text: 'お正月', yomi: 'おしょうがつ' }, { text: '初詣', yomi: 'はつもうで' },
  { text: '初日の出', yomi: 'はつひので' }, { text: '年賀状', yomi: 'ねんがじょう' }, { text: 'お年玉', yomi: 'おとしだま' },
  { text: '門松', yomi: 'かどまつ' }, { text: '鏡餅', yomi: 'かがみもち' }, { text: 'おせち', yomi: 'おせち' },
  { text: '雑煮', yomi: 'ぞうに' }, { text: '書き初め', yomi: 'かきぞめ' }, { text: '凧揚げ', yomi: 'たこあげ' },
  { text: '羽根つき', yomi: 'はねつき' }, { text: '七草', yomi: 'ななくさ' }, { text: '成人式', yomi: 'せいじんしき' },
  { text: '春休み', yomi: 'はるやすみ' }, { text: '菜の花', yomi: 'なのはな' }, { text: '梅の花', yomi: 'うめのはな' },
  { text: 'つくし', yomi: 'つくし' }, { text: '桜並木', yomi: 'さくらなみき' }, { text: '新緑', yomi: 'しんりょく' },
  { text: '若葉', yomi: 'わかば' }, { text: '五月晴れ', yomi: 'さつきばれ' }, { text: '梅雨空', yomi: 'つゆぞら' },
  { text: '紫陽花', yomi: 'あじさい' }, { text: '冬眠', yomi: 'とうみん' }, { text: '暖冬', yomi: 'だんとう' },
  { text: '白鳥', yomi: 'はくちょう' }, { text: '渡り鳥', yomi: 'わたりどり' }, { text: 'つばめ', yomi: 'つばめ' },
  { text: '暦', yomi: 'こよみ' }, { text: '四季', yomi: 'しき' }, { text: '旬', yomi: 'しゅん' },
  // さらに足したお題（中学の英語で最初に習う基本の言葉の、日本語。人・時・色・数・方向・動詞・形容詞・くらし）
  // 人・家族・仕事
  { text: '父', yomi: 'ちち' }, { text: '母', yomi: 'はは' }, { text: '兄', yomi: 'あに' },
  { text: '姉', yomi: 'あね' }, { text: '弟', yomi: 'おとうと' }, { text: '妹', yomi: 'いもうと' },
  { text: '祖父', yomi: 'そふ' }, { text: '祖母', yomi: 'そぼ' }, { text: '両親', yomi: 'りょうしん' },
  { text: '家族', yomi: 'かぞく' }, { text: '兄弟', yomi: 'きょうだい' }, { text: '姉妹', yomi: 'しまい' },
  { text: '親戚', yomi: 'しんせき' }, { text: '赤ちゃん', yomi: 'あかちゃん' }, { text: '先生', yomi: 'せんせい' },
  { text: '生徒', yomi: 'せいと' }, { text: '学生', yomi: 'がくせい' }, { text: '医者', yomi: 'いしゃ' },
  { text: '看護師', yomi: 'かんごし' }, { text: '警察官', yomi: 'けいさつかん' }, { text: '消防士', yomi: 'しょうぼうし' },
  { text: '料理人', yomi: 'りょうりにん' }, { text: '歌手', yomi: 'かしゅ' }, { text: '画家', yomi: 'がか' },
  { text: '作家', yomi: 'さっか' }, { text: '大工', yomi: 'だいく' }, { text: '農家', yomi: 'のうか' },
  { text: '店員', yomi: 'てんいん' }, { text: '会社員', yomi: 'かいしゃいん' }, { text: '俳優', yomi: 'はいゆう' },
  { text: '少年', yomi: 'しょうねん' }, { text: '少女', yomi: 'しょうじょ' }, { text: '男の子', yomi: 'おとこのこ' },
  { text: '女の子', yomi: 'おんなのこ' }, { text: '大人', yomi: 'おとな' }, { text: '子供', yomi: 'こども' },
  { text: '人々', yomi: 'ひとびと' }, { text: '客', yomi: 'きゃく' }, { text: '友人', yomi: 'ゆうじん' },
  { text: '王様', yomi: 'おうさま' }, { text: '女王', yomi: 'じょおう' }, { text: '姫', yomi: 'ひめ' },
  { text: '英雄', yomi: 'えいゆう' }, { text: '仕事', yomi: 'しごと' },
  // 時・日・月
  { text: '朝', yomi: 'あさ' }, { text: '昼', yomi: 'ひる' }, { text: '夜', yomi: 'よる' },
  { text: '夕方', yomi: 'ゆうがた' }, { text: '午前', yomi: 'ごぜん' }, { text: '午後', yomi: 'ごご' },
  { text: '今日', yomi: 'きょう' }, { text: '明日', yomi: 'あした' }, { text: '昨日', yomi: 'きのう' },
  { text: '今週', yomi: 'こんしゅう' }, { text: '来週', yomi: 'らいしゅう' }, { text: '先週', yomi: 'せんしゅう' },
  { text: '毎日', yomi: 'まいにち' }, { text: '毎朝', yomi: 'まいあさ' }, { text: '毎晩', yomi: 'まいばん' },
  { text: '週末', yomi: 'しゅうまつ' }, { text: '月曜日', yomi: 'げつようび' }, { text: '火曜日', yomi: 'かようび' },
  { text: '水曜日', yomi: 'すいようび' }, { text: '木曜日', yomi: 'もくようび' }, { text: '金曜日', yomi: 'きんようび' },
  { text: '土曜日', yomi: 'どようび' }, { text: '日曜日', yomi: 'にちようび' }, { text: '一月', yomi: 'いちがつ' },
  { text: '二月', yomi: 'にがつ' }, { text: '三月', yomi: 'さんがつ' }, { text: '四月', yomi: 'しがつ' },
  { text: '五月', yomi: 'ごがつ' }, { text: '六月', yomi: 'ろくがつ' }, { text: '七月', yomi: 'しちがつ' },
  { text: '八月', yomi: 'はちがつ' }, { text: '九月', yomi: 'くがつ' }, { text: '十月', yomi: 'じゅうがつ' },
  { text: '十一月', yomi: 'じゅういちがつ' }, { text: '十二月', yomi: 'じゅうにがつ' }, { text: '誕生日', yomi: 'たんじょうび' },
  { text: '時間', yomi: 'じかん' }, { text: '今', yomi: 'いま' }, { text: '以前', yomi: 'いぜん' },
  { text: '将来', yomi: 'しょうらい' }, { text: '過去', yomi: 'かこ' }, { text: '未来', yomi: 'みらい' },
  { text: '現在', yomi: 'げんざい' }, { text: '最初', yomi: 'さいしょ' }, { text: '最後', yomi: 'さいご' },
  { text: '一番', yomi: 'いちばん' },
  // 色・数・量
  { text: '赤', yomi: 'あか' }, { text: '青', yomi: 'あお' }, { text: '黄色', yomi: 'きいろ' },
  { text: '緑', yomi: 'みどり' }, { text: '白', yomi: 'しろ' }, { text: '黒', yomi: 'くろ' },
  { text: '茶色', yomi: 'ちゃいろ' }, { text: '紫', yomi: 'むらさき' }, { text: '桃色', yomi: 'ももいろ' },
  { text: '灰色', yomi: 'はいいろ' }, { text: '水色', yomi: 'みずいろ' }, { text: '金色', yomi: 'きんいろ' },
  { text: '銀色', yomi: 'ぎんいろ' }, { text: '橙色', yomi: 'だいだいいろ' }, { text: '三つ', yomi: 'みっつ' },
  { text: '四つ', yomi: 'よっつ' }, { text: '五つ', yomi: 'いつつ' }, { text: '六つ', yomi: 'むっつ' },
  { text: '七つ', yomi: 'ななつ' }, { text: '八つ', yomi: 'やっつ' }, { text: '九つ', yomi: 'ここのつ' },
  { text: '十', yomi: 'とお' }, { text: '百', yomi: 'ひゃく' }, { text: '千', yomi: 'せん' },
  { text: '万', yomi: 'まん' }, { text: '一つ', yomi: 'ひとつ' }, { text: '二つ', yomi: 'ふたつ' },
  { text: '半分', yomi: 'はんぶん' }, { text: '全部', yomi: 'ぜんぶ' }, { text: '少し', yomi: 'すこし' },
  { text: 'たくさん', yomi: 'たくさん' }, { text: '数字', yomi: 'すうじ' },
  // 方向・場所
  { text: '右', yomi: 'みぎ' }, { text: '左', yomi: 'ひだり' }, { text: '上', yomi: 'うえ' },
  { text: '下', yomi: 'した' }, { text: '前', yomi: 'まえ' }, { text: '後ろ', yomi: 'うしろ' },
  { text: '中', yomi: 'なか' }, { text: '外', yomi: 'そと' }, { text: '北', yomi: 'きた' },
  { text: '南', yomi: 'みなみ' }, { text: '東', yomi: 'ひがし' }, { text: '西', yomi: 'にし' },
  { text: '隣', yomi: 'となり' }, { text: '横', yomi: 'よこ' }, { text: '向こう', yomi: 'むこう' },
  { text: '近く', yomi: 'ちかく' }, { text: '遠く', yomi: 'とおく' }, { text: '真ん中', yomi: 'まんなか' },
  { text: '角', yomi: 'かど' }, { text: '道', yomi: 'みち' }, { text: '橋', yomi: 'はし' },
  { text: '町', yomi: 'まち' }, { text: '村', yomi: 'むら' }, { text: '国', yomi: 'くに' },
  { text: '都市', yomi: 'とし' }, { text: '世界', yomi: 'せかい' }, { text: '家', yomi: 'いえ' },
  { text: '部屋', yomi: 'へや' }, { text: '庭', yomi: 'にわ' }, { text: '屋根', yomi: 'やね' },
  { text: '壁', yomi: 'かべ' }, { text: '床', yomi: 'ゆか' }, { text: '天井', yomi: 'てんじょう' },
  { text: '店', yomi: 'みせ' }, { text: '学校', yomi: 'がっこう' }, { text: '教会', yomi: 'きょうかい' },
  { text: '農場', yomi: 'のうじょう' }, { text: '海外', yomi: 'かいがい' }, { text: '外国', yomi: 'がいこく' },
  { text: '外国人', yomi: 'がいこくじん' }, { text: '故郷', yomi: 'ふるさと' }, { text: '田舎', yomi: 'いなか' },
  { text: '都会', yomi: 'とかい' },
  // 動作（動詞）
  { text: '食べる', yomi: 'たべる' }, { text: '飲む', yomi: 'のむ' }, { text: '走る', yomi: 'はしる' },
  { text: '歩く', yomi: 'あるく' }, { text: '泳ぐ', yomi: 'およぐ' }, { text: '飛ぶ', yomi: 'とぶ' },
  { text: '話す', yomi: 'はなす' }, { text: '聞く', yomi: 'きく' }, { text: '見る', yomi: 'みる' },
  { text: '読む', yomi: 'よむ' }, { text: '書く', yomi: 'かく' }, { text: '歌う', yomi: 'うたう' },
  { text: '踊る', yomi: 'おどる' }, { text: '遊ぶ', yomi: 'あそぶ' }, { text: '勉強', yomi: 'べんきょう' },
  { text: '学ぶ', yomi: 'まなぶ' }, { text: '教える', yomi: 'おしえる' }, { text: '覚える', yomi: 'おぼえる' },
  { text: '忘れる', yomi: 'わすれる' }, { text: '考える', yomi: 'かんがえる' }, { text: '思う', yomi: 'おもう' },
  { text: '知る', yomi: 'しる' }, { text: '分かる', yomi: 'わかる' }, { text: '使う', yomi: 'つかう' },
  { text: '作る', yomi: 'つくる' }, { text: '買う', yomi: 'かう' }, { text: '売る', yomi: 'うる' },
  { text: '持つ', yomi: 'もつ' }, { text: '待つ', yomi: 'まつ' }, { text: '行く', yomi: 'いく' },
  { text: '来る', yomi: 'くる' }, { text: '帰る', yomi: 'かえる' }, { text: '入る', yomi: 'はいる' },
  { text: '出る', yomi: 'でる' }, { text: '開ける', yomi: 'あける' }, { text: '閉める', yomi: 'しめる' },
  { text: '立つ', yomi: 'たつ' }, { text: '座る', yomi: 'すわる' }, { text: '寝る', yomi: 'ねる' },
  { text: '起きる', yomi: 'おきる' }, { text: '洗う', yomi: 'あらう' }, { text: '着る', yomi: 'きる' },
  { text: '脱ぐ', yomi: 'ぬぐ' }, { text: '乗る', yomi: 'のる' }, { text: '降りる', yomi: 'おりる' },
  { text: '会う', yomi: 'あう' }, { text: '送る', yomi: 'おくる' }, { text: '渡す', yomi: 'わたす' },
  { text: '受ける', yomi: 'うける' }, { text: '探す', yomi: 'さがす' }, { text: '見つける', yomi: 'みつける' },
  { text: '助ける', yomi: 'たすける' }, { text: '守る', yomi: 'まもる' }, { text: '戦う', yomi: 'たたかう' },
  { text: '勝つ', yomi: 'かつ' }, { text: '負ける', yomi: 'まける' }, { text: '笑う', yomi: 'わらう' },
  { text: '泣く', yomi: 'なく' }, { text: '怒る', yomi: 'おこる' }, { text: '喜ぶ', yomi: 'よろこぶ' },
  { text: '驚く', yomi: 'おどろく' }, { text: '愛する', yomi: 'あいする' }, { text: '願う', yomi: 'ねがう' },
  { text: '祈る', yomi: 'いのる' }, { text: '信じる', yomi: 'しんじる' }, { text: '選ぶ', yomi: 'えらぶ' },
  { text: '決める', yomi: 'きめる' }, { text: '始める', yomi: 'はじめる' }, { text: '終わる', yomi: 'おわる' },
  { text: '続ける', yomi: 'つづける' }, { text: '変わる', yomi: 'かわる' }, { text: '育てる', yomi: 'そだてる' },
  { text: '働く', yomi: 'はたらく' }, { text: '休む', yomi: 'やすむ' }, { text: '料理', yomi: 'りょうり' },
  { text: '運ぶ', yomi: 'はこぶ' }, { text: '拾う', yomi: 'ひろう' }, { text: '投げる', yomi: 'なげる' },
  { text: '打つ', yomi: 'うつ' }, { text: '蹴る', yomi: 'ける' }, { text: '押す', yomi: 'おす' },
  { text: '引く', yomi: 'ひく' }, { text: '切る', yomi: 'きる' }, { text: '焼く', yomi: 'やく' },
  { text: '煮る', yomi: 'にる' }, { text: '描く', yomi: 'えがく' }, { text: '払う', yomi: 'はらう' },
  { text: '貸す', yomi: 'かす' }, { text: '借りる', yomi: 'かりる' }, { text: '返す', yomi: 'かえす' },
  // 様子（形容詞など）
  { text: '大きい', yomi: 'おおきい' }, { text: '小さい', yomi: 'ちいさい' }, { text: '長い', yomi: 'ながい' },
  { text: '短い', yomi: 'みじかい' }, { text: '高い', yomi: 'たかい' }, { text: '低い', yomi: 'ひくい' },
  { text: '広い', yomi: 'ひろい' }, { text: '狭い', yomi: 'せまい' }, { text: '重い', yomi: 'おもい' },
  { text: '軽い', yomi: 'かるい' }, { text: '速い', yomi: 'はやい' }, { text: '遅い', yomi: 'おそい' },
  { text: '新しい', yomi: 'あたらしい' }, { text: '古い', yomi: 'ふるい' }, { text: '若い', yomi: 'わかい' },
  { text: '強い', yomi: 'つよい' }, { text: '弱い', yomi: 'よわい' }, { text: '多い', yomi: 'おおい' },
  { text: '少ない', yomi: 'すくない' }, { text: '良い', yomi: 'よい' }, { text: '悪い', yomi: 'わるい' },
  { text: '美しい', yomi: 'うつくしい' }, { text: 'きれい', yomi: 'きれい' }, { text: '楽しい', yomi: 'たのしい' },
  { text: '嬉しい', yomi: 'うれしい' }, { text: '悲しい', yomi: 'かなしい' }, { text: '忙しい', yomi: 'いそがしい' },
  { text: '優しい', yomi: 'やさしい' }, { text: '厳しい', yomi: 'きびしい' }, { text: '難しい', yomi: 'むずかしい' },
  { text: '面白い', yomi: 'おもしろい' }, { text: '明るい', yomi: 'あかるい' }, { text: '暗い', yomi: 'くらい' },
  { text: '熱い', yomi: 'あつい' }, { text: '冷たい', yomi: 'つめたい' }, { text: '甘い', yomi: 'あまい' },
  { text: '辛い', yomi: 'からい' }, { text: '苦い', yomi: 'にがい' }, { text: '酸っぱい', yomi: 'すっぱい' },
  { text: '美味しい', yomi: 'おいしい' }, { text: '痛い', yomi: 'いたい' }, { text: '眠い', yomi: 'ねむい' },
  { text: '元気', yomi: 'げんき' }, { text: '病気', yomi: 'びょうき' }, { text: '有名', yomi: 'ゆうめい' },
  { text: '大切', yomi: 'たいせつ' }, { text: '重要', yomi: 'じゅうよう' }, { text: '必要', yomi: 'ひつよう' },
  { text: '簡単', yomi: 'かんたん' }, { text: '特別', yomi: 'とくべつ' }, { text: '普通', yomi: 'ふつう' },
  { text: '本当', yomi: 'ほんとう' }, { text: '同じ', yomi: 'おなじ' }, { text: '違う', yomi: 'ちがう' },
  { text: '正しい', yomi: 'ただしい' }, { text: '安全', yomi: 'あんぜん' }, { text: '危険', yomi: 'きけん' },
  { text: '自由', yomi: 'じゆう' }, { text: '幸せ', yomi: 'しあわせ' }, { text: '静か', yomi: 'しずか' },
  { text: '賑やか', yomi: 'にぎやか' }, { text: '丈夫', yomi: 'じょうぶ' }, { text: '平気', yomi: 'へいき' },
  { text: '上手', yomi: 'じょうず' }, { text: '下手', yomi: 'へた' }, { text: '得意', yomi: 'とくい' },
  { text: '苦手', yomi: 'にがて' }, { text: '大好き', yomi: 'だいすき' }, { text: '大変', yomi: 'たいへん' },
  { text: '十分', yomi: 'じゅうぶん' },
  // くらしの言葉
  { text: '名前', yomi: 'なまえ' }, { text: '趣味', yomi: 'しゅみ' }, { text: '夢', yomi: 'ゆめ' },
  { text: '旅行', yomi: 'りょこう' }, { text: '旅', yomi: 'たび' }, { text: '写真', yomi: 'しゃしん' },
  { text: '映画', yomi: 'えいが' }, { text: '歌', yomi: 'うた' }, { text: '踊り', yomi: 'おどり' },
  { text: '物語', yomi: 'ものがたり' }, { text: '問題', yomi: 'もんだい' }, { text: '答え', yomi: 'こたえ' },
  { text: '質問', yomi: 'しつもん' }, { text: '意見', yomi: 'いけん' }, { text: '理由', yomi: 'りゆう' },
  { text: '言葉', yomi: 'ことば' }, { text: '言語', yomi: 'げんご' }, { text: '英語', yomi: 'えいご' },
  { text: '日本語', yomi: 'にほんご' }, { text: '文字', yomi: 'もじ' }, { text: '文章', yomi: 'ぶんしょう' },
  { text: '約束', yomi: 'やくそく' }, { text: '秘密', yomi: 'ひみつ' }, { text: '冒険', yomi: 'ぼうけん' },
  { text: '経験', yomi: 'けいけん' }, { text: '記憶', yomi: 'きおく' }, { text: '思い出', yomi: 'おもいで' },
  { text: '気持ち', yomi: 'きもち' }, { text: '心', yomi: 'こころ' }, { text: '体', yomi: 'からだ' },
  { text: '命', yomi: 'いのち' }, { text: '人生', yomi: 'じんせい' }, { text: '生活', yomi: 'せいかつ' },
  { text: '文化', yomi: 'ぶんか' }, { text: '伝統', yomi: 'でんとう' }, { text: '習慣', yomi: 'しゅうかん' },
  { text: '食事', yomi: 'しょくじ' }, { text: '昼食', yomi: 'ちゅうしょく' }, { text: '夕食', yomi: 'ゆうしょく' },
  { text: '朝食', yomi: 'ちょうしょく' }, { text: '飲み物', yomi: 'のみもの' }, { text: '食べ物', yomi: 'たべもの' },
  { text: '果物', yomi: 'くだもの' }, { text: '野菜', yomi: 'やさい' }, { text: '肉', yomi: 'にく' },
  { text: '魚', yomi: 'さかな' }, { text: '米', yomi: 'こめ' }, { text: '水', yomi: 'みず' },
  { text: 'お茶', yomi: 'おちゃ' }, { text: '塩', yomi: 'しお' }, { text: '油', yomi: 'あぶら' },
];
const SENTENCES = [ // 大剣士のお題（読みが6〜9文字の簡単な文章）。小学4〜6年生が分かる言葉で、句読点・記号なし
  { text: 'お城を守るぞ', yomi: 'おしろをまもるぞ' },
  { text: '雪が静かに降る', yomi: 'ゆきがしずかにふる' },
  { text: '今日は晴れだ', yomi: 'きょうははれだ' },
  { text: '本を読もう', yomi: 'ほんをよもう' },
  { text: 'ぼくは勇者だ', yomi: 'ぼくはゆうしゃだ' },
  { text: '空が青いね', yomi: 'そらがあおいね' },
  { text: '星がきれいだ', yomi: 'ほしがきれいだ' },
  { text: 'みんなで走る', yomi: 'みんなではしる' },
  { text: '明日は遠足だ', yomi: 'あしたはえんそくだ' },
  { text: '友達と遊ぶ', yomi: 'ともだちとあそぶ' },
  { text: '朝ごはんを食べる', yomi: 'あさごはんをたべる' },
  { text: '川で魚を釣る', yomi: 'かわでさかなをつる' },
  { text: '秋の風が吹く', yomi: 'あきのかぜがふく' },
  { text: '夕日がきれい', yomi: 'ゆうひがきれい' },
  { text: '力を合わせる', yomi: 'ちからをあわせる' },
  { text: '勇気を出そう', yomi: 'ゆうきをだそう' },
  { text: '宿題をやる', yomi: 'しゅくだいをやる' },
  { text: '図書室へ行く', yomi: 'としょしつへいく' },
  { text: '夏休みが好き', yomi: 'なつやすみがすき' },
  { text: '花がさいたよ', yomi: 'はながさいたよ' },
  { text: '空を飛びたい', yomi: 'そらをとびたい' },
  { text: '仲間をよぶ', yomi: 'なかまをよぶ' },
  { text: '海で泳ぐぞ', yomi: 'うみでおよぐぞ' },
  { text: 'ぼくは強い', yomi: 'ぼくはつよい' },
  // 学校・家・町のくらしの文章
  { text: 'ランドセルを持つ', yomi: 'らんどせるをもつ' },
  { text: '消しゴムで消す', yomi: 'けしごむでけす' },
  { text: '鉛筆を削る', yomi: 'えんぴつをけずる' },
  { text: '黒板に書く', yomi: 'こくばんにかく' },
  { text: '手を洗おう', yomi: 'てをあらおう' },
  { text: '歯をみがく', yomi: 'はをみがく' },
  { text: '電気を消す', yomi: 'でんきをけす' },
  { text: '窓を開ける', yomi: 'まどをあける' },
  { text: '布団で寝る', yomi: 'ふとんでねる' },
  { text: '朝は散歩する', yomi: 'あさはさんぽする' },
  { text: '電車に乗る', yomi: 'でんしゃにのる' },
  { text: '自転車で行く', yomi: 'じてんしゃでいく' },
  { text: '公園で遊ぶ', yomi: 'こうえんであそぶ' },
  { text: '犬と散歩する', yomi: 'いぬとさんぽする' },
  { text: '花に水をやる', yomi: 'はなにみずをやる' },
  { text: '時計を見る', yomi: 'とけいをみる' },
  { text: '地図を広げる', yomi: 'ちずをひろげる' },
  { text: '新聞を読む', yomi: 'しんぶんをよむ' },
  { text: '桜が咲いた', yomi: 'さくらがさいた' },
  { text: '雨がふってきた', yomi: 'あめがふってきた' },
  { text: '台風が近づく', yomi: 'たいふうがちかづく' },
  { text: '虹が出たよ', yomi: 'にじがでたよ' },
  { text: '大阪へ行きたい', yomi: 'おおさかへいきたい' },
  { text: '富士山は高い', yomi: 'ふじさんはたかい' },
  { text: '東京へ行く', yomi: 'とうきょうへいく' },
  { text: '鉄棒をがんばる', yomi: 'てつぼうをがんばる' },
  { text: '縄跳びをする', yomi: 'なわとびをする' },
  { text: '掃除をしよう', yomi: 'そうじをしよう' },
  { text: '宿題を出す', yomi: 'しゅくだいをだす' },
  { text: '時間割を見る', yomi: 'じかんわりをみる' },
  { text: '水筒を持つ', yomi: 'すいとうをもつ' },
  { text: '夕ごはんだよ', yomi: 'ゆうごはんだよ' },
  { text: '寿司を食べる', yomi: 'すしをたべる' },
  { text: '牛乳を飲む', yomi: 'ぎゅうにゅうをのむ' },
];
const TOPICS = { word: WORDS, sentence: SENTENCES };

// お題の長さ（読みのひらがなの数）は、戦闘では main.js の BATTLE_LEN、練習では PRACTICE.word で決まる（minLen 以上 maxLen 以下）
const MIN_LEN = { word: 3, sentence: 8 }; // minLen を渡さないとき（練習）の、これより短いお題は出さない
const lastTopic = {}; // 同じお題が続けて出ないようにする
function pickTopic(kind, maxLen = Infinity, minLen) {
  const all = TOPICS[kind] || WORDS;
  const min = minLen ?? (MIN_LEN[kind] || 1);
  let list = all.filter((t) => t.yomi.length >= min && t.yomi.length <= maxLen);
  if (list.length === 0) list = all; // 該当がなければ全部から選ぶ（打てなくなることを防ぐ）
  let item;
  do { item = list[Math.floor(Math.random() * list.length)]; }
  while (list.length > 1 && item === lastTopic[kind]);
  lastTopic[kind] = item;
  return item;
}

// ===== ローマ字の入力判定 =====
// ひらがな → 打てるローマ字（複数あるものは全部。先頭が表示に使う標準の打ち方）
const KANA = {};
const put = (kana, ...alts) => { KANA[kana] = alts; };
'あ:a い:i う:u え:e お:o か:ka き:ki く:ku け:ke こ:ko さ:sa す:su せ:se そ:so た:ta て:te と:to な:na に:ni ぬ:nu ね:ne の:no は:ha ひ:hi へ:he ほ:ho ま:ma み:mi む:mu め:me も:mo や:ya ゆ:yu よ:yo ら:ra り:ri る:ru れ:re ろ:ro わ:wa が:ga ぎ:gi ぐ:gu げ:ge ご:go ざ:za ず:zu ぜ:ze ぞ:zo だ:da で:de ど:do ば:ba び:bi ぶ:bu べ:be ぼ:bo ぱ:pa ぴ:pi ぷ:pu ぺ:pe ぽ:po'
  .split(' ').forEach((p) => { const [k, r] = p.split(':'); put(k, r); });
put('し', 'shi', 'si'); put('ち', 'chi', 'ti'); put('つ', 'tsu', 'tu'); put('ふ', 'fu', 'hu');
put('じ', 'ji', 'zi'); put('ぢ', 'di'); put('づ', 'du'); put('を', 'wo', 'o');
put('ぁ', 'xa', 'la'); put('ぃ', 'xi', 'li'); put('ぅ', 'xu', 'lu'); put('ぇ', 'xe', 'le'); put('ぉ', 'xo', 'lo');
put('ゃ', 'xya', 'lya'); put('ゅ', 'xyu', 'lyu'); put('ょ', 'xyo', 'lyo');
put('ー', '-');
// 小さい「ゃゅょ」がつく拗音
const YOON = {
  きゃ: ['kya'], きゅ: ['kyu'], きょ: ['kyo'], ぎゃ: ['gya'], ぎゅ: ['gyu'], ぎょ: ['gyo'],
  しゃ: ['sha', 'sya'], しゅ: ['shu', 'syu'], しょ: ['sho', 'syo'],
  じゃ: ['ja', 'zya', 'jya'], じゅ: ['ju', 'zyu', 'jyu'], じょ: ['jo', 'zyo', 'jyo'],
  ちゃ: ['cha', 'tya', 'cya'], ちゅ: ['chu', 'tyu', 'cyu'], ちょ: ['cho', 'tyo', 'cyo'],
  にゃ: ['nya'], にゅ: ['nyu'], にょ: ['nyo'], ひゃ: ['hya'], ひゅ: ['hyu'], ひょ: ['hyo'],
  びゃ: ['bya'], びゅ: ['byu'], びょ: ['byo'], ぴゃ: ['pya'], ぴゅ: ['pyu'], ぴょ: ['pyo'],
  みゃ: ['mya'], みゅ: ['myu'], みょ: ['myo'], りゃ: ['rya'], りゅ: ['ryu'], りょ: ['ryo'],
};
const SMALL_YOON = 'ゃゅょ';
const VOWELS = 'aiueo';

// ひらがなの読みを、打つ単位（トークン）に分ける。トークンは { kana, alts: [打てるローマ字…] }
function tokenize(yomi) {
  const chars = [...yomi];
  const tokens = [];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const pair = ch + (chars[i + 1] || '');
    if (YOON[pair]) { // きゃ など
      const first = KANA[ch][0];
      tokens.push({ kana: pair, alts: [...YOON[pair], first + KANA[chars[i + 1]][0]] });
      i++;
    } else if (ch === 'っ') {
      tokens.push({ kana: ch, sokuon: true, alts: [] });
    } else if (ch === 'ん') {
      tokens.push({ kana: ch, hatsuon: true, alts: [] });
    } else if (KANA[ch]) {
      tokens.push({ kana: ch, alts: KANA[ch].slice() });
    } else {
      throw new Error(`打てない文字: ${ch} (${yomi})`);
    }
  }
  // 「っ」は次の文字の子音を重ねる（kka）か、xtu / ltu で打つ。次の文字とひとまとめにする
  // 「ん」は nn か、次が子音のときの n（ただし次が n・y・母音で始まるときは nn だけ）
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    if (t.sokuon && next && !next.sokuon && !next.hatsuon) {
      const alts = [];
      for (const a of next.alts) if (!VOWELS.includes(a[0]) && a[0] !== 'n') alts.push(a[0] + a);
      for (const a of next.alts) { alts.push('xtu' + a, 'ltu' + a, 'xtsu' + a); }
      out.push({ kana: t.kana + next.kana, alts });
      i++;
    } else if (t.sokuon) {
      out.push({ kana: t.kana, alts: ['xtu', 'ltu', 'xtsu'] });
    } else if (t.hatsuon) {
      const nextFirst = next ? nextFirstLetters(tokens, i + 1) : [];
      const single = nextFirst.length > 0 && nextFirst.every((c) => !VOWELS.includes(c) && c !== 'n' && c !== 'y');
      out.push({ kana: t.kana, alts: single ? ['nn', "n'", 'n'] : ['nn', "n'"], extraN: single });
    } else {
      out.push(t);
    }
  }
  return out;
}
// 次のトークンが打ち始めに取りうる文字（「ん」が n 1回で済むかの判定に使う）
function nextFirstLetters(tokens, i) {
  const t = tokens[i];
  if (t.sokuon) { // 「っ」の次: 重ねる子音か、x / l
    const n2 = tokens[i + 1];
    const base = n2 && n2.alts.length ? n2.alts : (n2 && n2.hatsuon ? ['n'] : ['x']);
    return [...new Set([...base.map((a) => a[0]), 'x', 'l'])];
  }
  if (t.hatsuon) return ['n'];
  return [...new Set(t.alts.map((a) => a[0]))];
}

// 打つ人の状態。key(k) で1文字打つ: 'ok'（進んだ）/ 'miss'（違うキー）/ 'done'（打ち切った）
function createTyper(yomi) {
  const tokens = tokenize(yomi);
  let idx = 0;      // いま打っているトークン
  let buf = '';     // そのトークンで打った分
  let typed = '';   // これまでに打った全部
  let extraN = false; // 「ん」を n 1回で済ませた直後。もう1回 n を打っても受け付ける
  const typer = {
    tokens,
    get done() { return idx >= tokens.length; },
    get typed() { return typed; },
    get doneKana() { return tokens.slice(0, idx).map((t) => t.kana).join(''); },
    // これから打つぶんの表示用ローマ字（打っている途中のトークンは、打った続きの標準形）
    get rest() {
      if (idx >= tokens.length) return '';
      const cur = tokens[idx].alts.find((a) => a.startsWith(buf)) || '';
      let r = cur.slice(buf.length);
      for (let i = idx + 1; i < tokens.length; i++) r += tokens[i].alts[0];
      return r;
    },
    key(raw) {
      const k = raw.toLowerCase();
      if (idx >= tokens.length) return 'done';
      if (extraN && k === 'n' && buf === '') { extraN = false; typed += k; return 'ok'; } // 「ん」の2回目の n
      extraN = false;
      const tk = tokens[idx];
      const next = buf + k;
      if (!tk.alts.some((a) => a.startsWith(next))) return 'miss';
      buf = next;
      typed += k;
      if (tk.alts.includes(buf)) {
        // 「ん」を n 1回で打てたとき、あとに n がもう1回きても受け付ける
        extraN = !!tk.extraN && buf === 'n';
        idx++;
        buf = '';
        if (idx >= tokens.length) return 'done';
      }
      return 'ok';
    },
  };
  return typer;
}

// 画面表示のための文字の整形
function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
