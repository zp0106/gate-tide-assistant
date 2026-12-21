# 发布流程
1. 读取 main 当前 SHA，保留原始提交作为回退点。
2. 在内存中准备全部变更，一次 create_tree（基于当前提交），一次 create_commit（父提交为原 main）。禁止逐文件上传正式版本。
3. 发布前检查 index.html、version.json、js/app.js、js/version.js、sw.js 版本一致，所有本地脚本和样式包含于离线缓存；运行 node tests/release.cjs 和现有测试。
4. 检查 main 未被他人更新；使用 expected_sha 和 force:false 更新 main。冲突时重新读取，不强推。
5. 如果工具中断，先查询 main 是否已经指向目标提交，避免重复提交。
6. 分别核实仓库版本和 Pages 实际 version.json；未验证线上不得声称部署完成。仅修改文档或测试时不提升应用版本或缓存版本。
