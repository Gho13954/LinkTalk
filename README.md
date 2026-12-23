# LinkTalk

运行环境为内网中的单台服务器和桌面浏览器。前端、接口和 .NET 10 运行时已打进同一可执行文件，服务端不依赖外部消息服务、字体、CDN 或数据库。

## 运行

按服务器系统选择发布目录，保留同目录的 `appsettings.json`。客户端只需要浏览器。

| 服务器 | 程序 |
| --- | --- |
| Windows x64 | `../LocalServer/LinkTalk/win-x64/LinkTalk.exe` |
| macOS Apple 芯片 | `../LocalServer/LinkTalk/osx-arm64/LinkTalk` |
| Linux x64（glibc） | `../LocalServer/LinkTalk/linux-x64/LinkTalk` |

1. 将程序放到可写目录，直接启动。在服务器本机打开 <http://127.0.0.1:5288/admin> 创建唯一管理员。首次初始化仅允许回环请求。无桌面的服务器也可以通过内网 SSH 本地端口转发完成初始化。
2. 管理入口为 `/admin`，成员聊天入口为 `/`。管理员显示名固定为“管理员”，登录账号保持不变。管理员只能在后台登录。成员和管理员点击各自头像可修改密码或登出。修改密码需要验证当前密码，成功后重新登录。管理员不参与聊天，不会收到消息或出现在联系人中，旧版管理员参与过的私聊和管理员发出的历史消息保留在磁盘上，聊天界面不再展示。用户管理仅显示普通成员，可新增、搜索、编辑、删除和单独重置密码。旧账号缺失的创建时间和修改时间显示为“—”。管理员身份固定。旧版如有多位管理员，升级时保留最早创建且启用的一位，其他管理员转为成员。会话报表按服务器当地日期和类型统计成员消息。
3. 在全局参数中通过“会话保留数”设定每个会话的消息上限，取值 1 至 5000，默认 200。广播和每对用户分别计数。调低会立即永久裁剪超出的旧消息。
4. 默认监听所有 IPv4 网卡。启动前请在防火墙上只允许需要使用的内网子网访问该端口，请勿映射至公网。客户端填写服务器的实际内网 IP，例如 `http://192.168.10.20:5288/`。正式部署建议使用受信任的 HTTPS。

在“用户管理”勾选一名或多名成员，点击“删除”并确认。服务器会退出这些账号，永久清理账号信息、笔记和相关的全部私聊（包括自聊及对方发来的消息）。已发广播按原会话保留数保存，发送人显示为“已删除用户”。不会复用用户编号。已下载的文件、外部备份和离线设备的数据不随服务器删除。

在“会话报表”点击“导出”，仅管理员可下载包含全部保留记录的 Excel 文件。广播单独一张工作表，每对私聊一张工作表，双方发言按发送顺序排列。文件包含服务器当地时间、当前姓名与账号、消息正文和旧版管理员参与过的历史记录。文件未加密，请妥善保管。已清理的消息无法导出。

聊天页的左侧“联系”可发起私聊。第一行带“我”标记，可向自己发消息。自发消息遵循私聊的保留和导出规则，不触发未读或桌面通知。“聊天”显示广播及已有会话。列表标题左边的按钮用于收起或展开导航栏。

“笔记”支持搜索、编辑、预览、导入 UTF-8 Markdown 文件，以及导出 Markdown 或 TXT 纯文本。导入后点击“保存”或按 Ctrl+S / ⌘S 写入服务器。标题用作导出文件名，选择 .md 时保留 Markdown 原文，选择 .txt 时导出可读的纯文本。预览采用本地内置的 markdown-it 15.1.0，不执行原始 HTML，不加载远程图片。笔记按账号存放在 `data/notes/用户ID.json`，应用内仅本人可访问，不计入会话报表和聊天导出。服务器文件为明文，请妥善保护数据目录。

后台“全局参数”中的“笔记上限”默认每人 10 篇。调低上限保留已有内容，达到或超过上限仍可编辑、删除、导出。上限按篇数计算，单次保存请求受服务器 30 MB 请求大小限制。

后台不提供记住密码功能。成员勾选“记住密码”并登录成功后，下次打开同一地址会自动填入账号和密码。退出登录会保留记录，取消勾选或主动修改密码会清除记录。原有 Web Crypto 存储格式保持兼容。普通 HTTP 内网地址缺少 Web Crypto 时，使用内置的 TweetNaCl.js 1.0.3 secretbox。密钥和密文都在浏览器本机，同一来源的脚本可读取，能使用该浏览器配置的人也能查看密码。HTTP 传输的密码、令牌和消息可能被截取，页面也可能被篡改。请优先使用 HTTPS，勿在共用电脑记住密码。

本机试用目录 `../LocalServer/LinkTalk/preview` 与正式包隔离，内含演示账号和消息。请勿用该目录部署。

## 端口与 HTTPS

以下示例配置了 HTTPS，保留 `0.0.0.0` 即可监听所有 IPv4 网卡。

```json
{
  "Server": {
    "Address": "0.0.0.0",
    "Port": 5288,
    "Certificate": "linktalk.pfx",
    "DataDirectory": "data"
  }
}
```

- 配置文件和相对路径都以程序所在目录为基准。已有配置优先生效。如果旧配置仍为 `127.0.0.1`，需一次性将 `Server.Address` 改为 `0.0.0.0`。修改配置后重启。
- 将包含私钥的 PFX 放在指定位置，可通过进程环境变量 `Server__CertificatePassword` 传入密码。使用 IP 访问时，证书 SAN 必须包含该 IP，且员工电脑信任签发机构。可使用内网 CA，无需公网或域名。留空 `Certificate` 将使用明文 HTTP。
- 一个账号只保留一次登录，新登录成功会让旧登录立即失效。令牌自登录起有效 24 小时。浏览器通过 sessionStorage 在当前标签页内保存，关闭标签页后可能需要重新登录。退出登录、修改账号标识或重置密码会使相应令牌失效。未读红点、常用表情和主题保存在本机浏览器。不会向对方发送已读回执。

## Windows 和 Edge 通知

私聊和广播都提醒，包含当前会话，不展示正文。请让聊天标签页保持在线。已关闭、休眠、断网或系统勿扰时无法保证弹窗。重连后会读取保留的历史记录。

- **普通 HTTP** 直接访问 `http://192.168.10.20:5288/` 即可使用页内提醒。点击提醒可打开会话。浏览器最小化时，页内提醒不会弹到 Windows 桌面。
- **推荐使用 HTTPS** 访问 `https://192.168.10.20:5288/`，在 Windows 通知设置中允许 Edge 发送通知，点击聊天页的铃铛，选择“开启”并允许，随后点击“测试”。
- **仅限无法部署 TLS 的受管内网** 由现场管理员评估后，可在客户端 Edge 的 [OverrideSecurityRestrictionsOnInsecureOrigin](https://learn.microsoft.com/deployedge/microsoft-edge-policies/overridesecurityrestrictionsoninsecureorigin) 策略中只添加实际使用的来源，例如 `http://192.168.10.20:5288`。勿使用通配符。该例外会放宽此来源的多项浏览器保护，连接依然没有加密。重启 Edge 后在 `edge://policy` 核对策略，再通过铃铛授权。需要集中授权时，可由管理员在 [NotificationsAllowedForUrls](https://learn.microsoft.com/deployedge/microsoft-edge-policies/notificationsallowedforurls) 中单独允许同一来源。仅允许通知无法让普通 HTTP 变成安全上下文。LinkTalk 不修改客户端策略。

### 在 Windows 客户端配置 Edge

以下步骤只适用于经管理员确认需要使用 HTTP 桌面通知的电脑。企业已统一管理 Edge 时，请由管理员集中下发。每台客户端只需配置一次，更新服务器程序不需要重新配置。

1. 在接收通知的 Windows 电脑上，按 Win + R，输入 `regedit`，以管理员权限打开注册表编辑器。
2. 定位到 `HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Microsoft\Edge\OverrideSecurityRestrictionsOnInsecureOrigin`。右键上级文件夹，选择“新建 → 项”，补齐缺失的项。
3. 在右侧新建“字符串值”（REG_SZ），名称填 `1`。若已有条目，请使用下一个未占用的数字，保留原值。双击新值，填写完整来源，例如 `http://192.168.10.20:5288`。请替换为现场服务器的实际 IP 和端口，勿填写 `0.0.0.0`、路径或通配符。
4. 完全退出并重启 Edge，打开 `edge://policy`，核对上述策略名称、地址与状态。确认生效后登录 LinkTalk，点击铃铛，选择“开启”并允许通知，再点“测试”。如果已授权，直接点“测试”。
5. 如需撤销，只删除本次添加的字符串值并重启 Edge。切换到受信任的 HTTPS 后建议撤销 HTTP 例外。

## 数据与分层

- `LinkTalk.Entity` 定义文件实体，`LinkTalk.Model` 定义参数和响应模型。
- `LinkTalk.Service` 负责本地 JSON 读写和内存数据。启动时加载数据，单次发信只重写对应会话，通过同目录临时文件写入、刷盘、替换后才向在线用户分发。
- `LinkTalk.Business` 包含账号和会话 BLL，负责鉴权、权限、保留条数和在线分发。
- `LinkTalk.WebAPI` 提供 Controller、同端口页面和实时 NDJSON 流。浏览器用 POST 发信，通过带令牌的长连接收信。若增加反向代理，需禁用该流的响应缓存及缓冲。
- `LinkTalk.WebUI` 包含 HTML、CSS、JavaScript 和 SVG，作为程序集资源嵌入。修改后重新编译。

数据目录由单一进程独占。用户文件保存加盐的密码派生值，令牌文件保存摘要和到期时间。消息以可读 JSON 保存在 `rooms/global.json` 和 `rooms/小用户ID-大用户ID.json`，由服务端限制会话参与人访问。请限制操作系统目录权限。备份时先停服并复制整个数据目录，升级时保留数据和配置文件。当前版本适合单机小团队，内存与保留的总消息量相关。

## 签名和升级

打包脚本将程序放到与代码目录同级的 `LocalServer/LinkTalk`，已有配置文件保持不变。Windows 升级时停服备份，只替换 `LinkTalk.exe`，保留现场的 `appsettings.json`、证书和整个数据目录，重启后刷新聊天页。通知由浏览器发送，权限随浏览器配置和站点来源保存，与服务端 EXE 版本无关。使用同一浏览器配置并保持协议、主机名或 IP 和端口不变，通常无需再次授权。切换地址、清除站点权限或更改管理策略后需要重新检查授权。

macOS 打包固定使用标识 `LinkTalk`，签名脚本校验本地证书指纹与指定要求。请妥善保管 `~/Library/Application Support/LinkTalkBuild/signing`，迁移构建机时恢复该目录。仅全新安装且没有历史签名时执行一次 `python3 scripts/sign_macos.py --initialize`。本地签名未经过 Apple 公证。Windows 包没有 Authenticode 证书。

## 开发和打包

使用 .NET 10 SDK，开发运行的配置来自 LinkTalk.WebAPI/appsettings.json，默认数据在构建输出目录下。

```sh
dotnet build
dotnet run --project LinkTalk.WebAPI
./scripts/publish.sh
```

Windows 可用以下命令发布到独立目录。更新已有安装时，先停止服务，再仅替换 `LinkTalk.exe`，保留现场 `appsettings.json` 与整个 `data` 目录。

```powershell
dotnet publish LinkTalk.WebAPI -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o ../LocalServer/LinkTalk/win-x64-build
```

NuGet.Config 清空了远程源。跨系统打包需要预先缓存目标平台的 .NET 运行时包、应用宿主包和 ILLink.Tasks。缺少缓存时可在构建机用 `dotnet restore LinkTalk.WebAPI -r win-x64 -p:PublishSingleFile=true --source 本地包目录` 预热，按实际平台替换运行时标识。正式服务器无需 SDK 或 Node.js。
