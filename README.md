# 宝可梦绿宝石 TCG 抽卡经营模拟器（Emerald Holo Card Studio）

> 开源、非盈利同人项目。完整收录《宝可梦 绿宝石》（Gen 3）全国图鉴 **#001 ~ #386** 宝可梦，真实接入 [TCGdex](https://tcgdex.dev/) 开源卡面数据，并结合 `holo-card-studio` 工艺打造 4 层全彩浮世绘水墨全息旗舰神卡与 3D WebGL 鉴赏室。

## 核心玩法与特色

- **全 386 全国图鉴分弹体系**：划分 `EM1 丰缘启程`、`EM2 海陆神域`、`EM3 关都传承`、`EM4 城都秘境` 与终局高阶色违弹 `EM-SP 对战开拓区：闪耀绿宝石`。
- **PTCG 日版/简中盒保底与方差模型**：支持散包撕袋 + **露边预判悬念**，以及整盒 30 包保底（`1 SR+`、`3 AR`、`4 RR`、`1 ACE`、`1 大师球闪`、`12% 双闪盒`、`0.5% 神包 God Pack`）。
- **Holo Card Studio 3D 全息鉴赏室**：内置 Three.js WebGL 多层视差 Shader（`background` + 透明 `subject` + 水墨 `lineart` 高光扫光 + `text` + 钻石晶芒 `Voronoi` + `UnrealBloomPass`），支持拖拽倾斜、翻转卡背、4 项材质/景深实时滑块与保存 PNG。
- **深度卡店经营循环**：6 大绿宝石训练家客群 × Logistic 差异化溢价成交曲线、镇店之宝展示柜声望杠杆、PSA/BGS 送检评级（7~10 分黑标 4.5x）、3 日周期二级市场行情事件、VIP 高价急收、四大升级树与全国 386 永久图鉴。

## 策划文档

- [01-card-pool-and-economy-spec.md](./docs/01-card-pool-and-economy-spec.md) — 386 图鉴卡池划分、稀有度与 10 万次蒙特卡洛经济校验
- [02-gameplay-and-shop-loop.md](./docs/02-gameplay-and-shop-loop.md) — 每日经营日程、NPC 客群公式、升级树与成就系统

## 本地运行与构建

```bash
npm install
npm run dev      # 启动本地开发服务器
npm run build    # 构建生产包至 dist/
```

## GitHub Pages 一键在线游玩

本项目已内置 `.github/workflows/deploy.yml` 与 `base: './'` 相对路径配置。推送到 GitHub `main` 分支后，在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**，即可自动生成点击即玩的在线网页链接。

## 开源声明与致谢

- 卡面元数据与图像来源：[TCGdex API](https://tcgdex.dev/)
- Pokémon 及其角色版权归属 Nintendo / Creatures Inc. / GAME FREAK Inc.；本项目仅作非商业学习与同人展示用途。
