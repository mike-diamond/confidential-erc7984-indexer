Output demo/demo.gif
Set Shell bash
Set FontSize 13
Set Width 1180
Set Height 820
Set Padding 18
Set Theme "Dracula"
Set TypingSpeed 25ms

Type "AL=0x68872B216C99329A7C5EC7a59Af48B1187Bef831 DEP=0xF1e2195De0bB4CdF280Bda57FC9cFfbEcA56acf9"
Enter
Type "clear"
Enter
Sleep 500ms

Type "# Confidential ERC-7984 indexer - cleartext read API (live on Sepolia)"
Enter
Sleep 800ms

Type "# health: how far behind + decryption-state counts"
Enter
Type "curl -s localhost:42069/v1/health | jq"
Enter
Sleep 3s

Type "# Alice's history: alice->bob decrypted via an ACL DELEGATION (indexer is NOT a party)"
Enter
Type "curl -s localhost:42069/v1/addresses/$AL/transfers | jq '.items[] | {kind,direction,counterparty,amount,state}'"
Enter
Sleep 4s

Type "# Alice's cleartext balance (2000 received - 1000 sent)"
Enter
Type "curl -s localhost:42069/v1/addresses/$AL/balance | jq"
Enter
Sleep 3s

Type "# Indexer's own history: shield + party transfer, both decrypted"
Enter
Type "curl -s localhost:42069/v1/addresses/$DEP/transfers | jq '.items[] | {kind,direction,amount,state}'"
Enter
Sleep 4s
