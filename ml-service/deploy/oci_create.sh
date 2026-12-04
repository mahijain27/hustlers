#!/bin/bash
# Run inside Oracle Cloud Shell. Creates an Always-Free ARM server (2 OCPU / 12 GB, Ubuntu 22.04)
# with its own network, port 7860 open, and runs cloud_init.sh on first boot.
set -e
T=$OCI_TENANCY
RAW=https://raw.githubusercontent.com/mahijain27/hustlers/ml-test/ml-service/deploy
curl -fsSL $RAW/cloud_init.sh -o ~/rxguard_cloud_init.sh
[ -f ~/.ssh/id_rsa ] || ssh-keygen -t rsa -b 4096 -N "" -f ~/.ssh/id_rsa -q
AD=$(oci iam availability-domain list -c $T --query 'data[0].name' --raw-output)
IMG=$(oci compute image list -c $T --operating-system "Canonical Ubuntu" --operating-system-version "22.04" \
      --shape VM.Standard.A1.Flex --sort-by TIMECREATED --sort-order DESC --limit 1 --query 'data[0].id' --raw-output)
echo "AD=$AD"; echo "IMAGE=$IMG"

# Every step finds-or-creates, so the script can be re-run safely
VCN=$(oci network vcn list -c $T --display-name rxguard-vcn --lifecycle-state AVAILABLE --query 'data[0].id' --raw-output 2>/dev/null || true)
if [ -z "$VCN" ] || [ "$VCN" = "null" ]; then
  VCN=$(oci network vcn create -c $T --cidr-blocks '["10.0.0.0/16"]' --display-name rxguard-vcn --dns-label rxguard \
        --wait-for-state AVAILABLE --query 'data.id' --raw-output)
fi
echo "VCN=$VCN"
IGW=$(oci network internet-gateway list -c $T --vcn-id $VCN --query 'data[0].id' --raw-output 2>/dev/null || true)
if [ -z "$IGW" ] || [ "$IGW" = "null" ]; then
  IGW=$(oci network internet-gateway create -c $T --vcn-id $VCN --is-enabled true --display-name rxguard-igw \
        --wait-for-state AVAILABLE --query 'data.id' --raw-output)
fi
echo "IGW=$IGW"
RT=$(oci network vcn get --vcn-id $VCN --query 'data."default-route-table-id"' --raw-output)
oci network route-table update --rt-id $RT --force \
    --route-rules "[{\"destination\":\"0.0.0.0/0\",\"destinationType\":\"CIDR_BLOCK\",\"networkEntityId\":\"$IGW\"}]" >/dev/null
SL=$(oci network vcn get --vcn-id $VCN --query 'data."default-security-list-id"' --raw-output)
oci network security-list update --security-list-id $SL --force \
    --egress-security-rules '[{"destination":"0.0.0.0/0","protocol":"all","isStateless":false}]' \
    --ingress-security-rules '[{"source":"0.0.0.0/0","protocol":"6","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":22,"max":22}}},{"source":"0.0.0.0/0","protocol":"6","isStateless":false,"tcpOptions":{"destinationPortRange":{"min":7860,"max":7860}}}]' >/dev/null
echo "routes + firewall (22, 7860) set"
SUBX=$(oci network subnet list -c $T --vcn-id $VCN --query 'data[0].id' --raw-output 2>/dev/null || true)
if [ -z "$SUBX" ] || [ "$SUBX" = "null" ]; then
  oci network subnet create -c $T --vcn-id $VCN --cidr-block 10.0.0.0/24 --display-name rxguard-subnet --dns-label sub \
      --wait-for-state AVAILABLE >/dev/null
fi
SUB=$(oci network subnet list -c $T --vcn-id $VCN --query 'data[0].id' --raw-output)
echo "VCN ready"

EXIST=$(oci compute instance list -c $T --display-name rxguard-ml --lifecycle-state RUNNING --query 'data[0].id' --raw-output 2>/dev/null || true)
if [ -n "$EXIST" ] && [ "$EXIST" != "null" ]; then
  IP=$(oci compute instance list-vnics --instance-id $EXIST --query 'data[0]."public-ip"' --raw-output)
  echo "SERVER ALREADY EXISTS   PUBLIC_IP=$IP"; exit 0
fi
# Free ARM capacity is sometimes short: retry for a while
for i in $(seq 1 40); do
  # alternate between 2 OCPU/12 GB and 1 OCPU/6 GB (both inside the Always Free limit)
  if [ $((i % 2)) -eq 1 ]; then CFG='{"ocpus":2,"memoryInGBs":12}'; else CFG='{"ocpus":1,"memoryInGBs":6}'; fi
  if oci compute instance launch -c $T --availability-domain "$AD" --display-name rxguard-ml \
      --shape VM.Standard.A1.Flex --shape-config "$CFG" \
      --image-id $IMG --subnet-id $SUB --assign-public-ip true --boot-volume-size-in-gbs 50 \
      --ssh-authorized-keys-file ~/.ssh/id_rsa.pub --user-data-file ~/rxguard_cloud_init.sh \
      --wait-for-state RUNNING > ~/rxguard_instance.json 2> ~/rxguard_err.txt; then
    break
  fi
  echo "attempt $i ($CFG) failed: $(grep -o '"message": "[^"]*' ~/rxguard_err.txt | head -1)"; sleep 45
done
ID=$(python3 -c "import json;print(json.load(open('$HOME/rxguard_instance.json'))['data']['id'])")
IP=$(oci compute instance list-vnics --instance-id $ID --query 'data[0]."public-ip"' --raw-output)
echo "=========================================="
echo "RXGUARD SERVER RUNNING   PUBLIC_IP=$IP"
echo "Setup inside the server takes ~20-30 min. Then: http://$IP:7860/"
echo "=========================================="
