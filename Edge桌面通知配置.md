# LinkTalk · Edge 桌面通知配置

在**需要接收通知的 Windows 电脑**上操作。配置成功后，保持聊天页在线，即使 Edge 最小化，也可以收到私聊和广播的桌面通知。

| 当前访问方式 | 从哪里开始 |
| --- | --- |
| 内网 HTTP，例如 `http://192.168.1.100:5288` | 从第 1 步开始 |
| 已受信任的 HTTPS 或本机 `localhost` | 直接到第 3 步 |

> **安全提示**　HTTP 例外会放宽 Edge 对指定地址的安全限制，密码和消息仍以明文传输。仅在无法部署 HTTPS 的可信内网使用。若公司统一管理 Edge，请由管理员下发策略。

## 1. 添加内网地址

1. 按 **Win + R**，输入 `regedit`，按 **Ctrl + Shift + Enter** 以管理员身份运行。
2. 将下面的路径粘贴到注册表编辑器顶部的地址栏，按回车。

   ```text
   HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Microsoft\Edge\OverrideSecurityRestrictionsOnInsecureOrigin
   ```

3. 如果找不到该路径，从 `HKEY_LOCAL_MACHINE\SOFTWARE\Policies\Microsoft` 开始，右键上级目录，选择 **新建 → 项**，依次补齐缺少的 `Edge` 和 `OverrideSecurityRestrictionsOnInsecureOrigin`。
4. 选中最后一项，在右侧空白处右键，选择 **新建 → 字符串值**。按下表填写，双击该值可编辑“数值数据”。

   | 字段 | 填写内容 |
   | --- | --- |
   | 名称 | `1`。已有同名值时使用下一个空闲编号，保留原值 |
   | 类型 | `REG_SZ`（字符串值） |
   | 数值数据 | `http://192.168.1.100:5288` |

   **请把示例 IP 和端口换成聊天页的实际地址。** 保留 `http://`，只填到端口为止。不要填写 `0.0.0.0`、`/admin` 或通配符。已有相同地址时无需重复添加。

## 2. 检查策略

1. 完全退出 Edge，再重新打开。
2. 在 Edge 地址栏输入 `edge://policy`，按回车。
3. 搜索 `OverrideSecurityRestrictionsOnInsecureOrigin`，确认策略值包含实际访问地址，且状态无错误。

## 3. 开启并测试通知

1. 打开 LinkTalk 聊天页，用普通成员账号登录。
2. 点击左侧的**铃铛**。看到“桌面通知”后，点击**开启**，在 Edge 提示中选择**允许**。已开启时直接点击**测试**。
3. 确认 Windows 桌面出现 LinkTalk 通知。保持聊天页打开，将 Edge 最小化，请另一位成员发来私聊。点击通知，确认打开对应会话。

## 收不到通知时

| 现象 | 检查方法 |
| --- | --- |
| 铃铛仍显示“页内通知” | 核对策略中的协议、IP、端口与地址栏是否一致，完全退出并重启 Edge |
| 曾在 Edge 中拒绝通知 | 点击地址栏左侧的站点图标，打开网站权限，将“通知”设为“允许”，刷新聊天页 |
| 显示“已发送”，桌面没有弹窗 | 在 Windows 的“设置 → 系统 → 通知”中允许 Microsoft Edge 显示通知横幅，并检查勿扰或专注助手设置 |
| 最小化后收不到消息 | 检查聊天标签页是否仍在线、是否进入休眠，以及电脑能否访问内网服务器 |

## 更新与撤销

仅替换服务器上的 `LinkTalk.exe` 时，使用原来的浏览器配置、协议、IP 和端口，通常无需重新授权。

切换到受信任的 HTTPS 或停用服务后，回到第 1 步的注册表路径，核对地址，**只删除本次添加的字符串值**，再重启 Edge。请保留其他条目和上级目录。

微软官方文档提供了[指定地址的安全例外策略](https://learn.microsoft.com/zh-cn/deployedge/microsoft-edge-policies/overridesecurityrestrictionsoninsecureorigin)和[检查 Edge 策略的方法](https://learn.microsoft.com/zh-cn/deployedge/configure-microsoft-edge)。
