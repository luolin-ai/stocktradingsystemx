'use client';

import {
  Box,
  Flex,
  Text,
  VStack,
  HStack,
  Card,
  CardBody,
  CardHeader,
  Heading,
  useColorModeValue,
  Button,
  Icon,
  SimpleGrid,
  Input,
  InputGroup,
  InputLeftElement,
  Badge,
  Avatar,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  useDisclosure,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Select,
} from '@chakra-ui/react';
import { useState } from 'react';
import { MdPeople, MdSearch, MdAdd, MdEdit, MdDelete, MdMoreVert, MdVisibility } from 'react-icons/md';

export default function UserManagement() {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const { isOpen, onOpen, onClose } = useDisclosure();
  
  const bgColor = useColorModeValue('white', 'navy.800');
  const textColor = useColorModeValue('secondaryGray.900', 'white');
  const borderColor = useColorModeValue('secondaryGray.200', 'whiteAlpha.100');

  const users = [
    {
      id: 1,
      name: '张三',
      email: 'zhangsan@example.com',
      role: 'admin',
      status: 'active',
      lastLogin: '2024-01-15 14:30',
      avatar: '张',
    },
    {
      id: 2,
      name: '李四',
      email: 'lisi@example.com',
      role: 'user',
      status: 'active',
      lastLogin: '2024-01-14 09:15',
      avatar: '李',
    },
    {
      id: 3,
      name: '王五',
      email: 'wangwu@example.com',
      role: 'moderator',
      status: 'inactive',
      lastLogin: '2024-01-10 16:45',
      avatar: '王',
    },
    {
      id: 4,
      name: '赵六',
      email: 'zhaoliu@example.com',
      role: 'user',
      status: 'active',
      lastLogin: '2024-01-15 11:20',
      avatar: '赵',
    },
  ];

  const roles = [
    { value: '', label: '所有角色' },
    { value: 'admin', label: '管理员' },
    { value: 'moderator', label: '版主' },
    { value: 'user', label: '用户' },
  ];

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = !selectedRole || user.role === selectedRole;
    return matchesSearch && matchesRole;
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'red';
      case 'moderator': return 'orange';
      case 'user': return 'blue';
      default: return 'gray';
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin': return '管理员';
      case 'moderator': return '版主';
      case 'user': return '用户';
      default: return role;
    }
  };

  const getStatusColor = (status: string) => {
    return status === 'active' ? 'green' : 'gray';
  };

  const getStatusLabel = (status: string) => {
    return status === 'active' ? '活跃' : '非活跃';
  };

  return (
    <Box p="20px">
      <Flex direction="column" gap="20px">
        {/* 标题 */}
        <Box>
          <Heading size="lg" color={textColor} mb="8px">
            用户管理
          </Heading>
          <Text color="gray.500">
            管理系统用户、权限和账户状态
          </Text>
        </Box>

        {/* 统计卡片 */}
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing="20px">
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack spacing="8px">
                <Icon as={MdPeople} boxSize="32px" color="blue.500" />
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.length}
                </Text>
                <Text color="gray.500" fontSize="sm">
                  总用户数
                </Text>
              </VStack>
            </CardBody>
          </Card>
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack spacing="8px">
                <Icon as={MdPeople} boxSize="32px" color="green.500" />
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.filter(u => u.status === 'active').length}
                </Text>
                <Text color="gray.500" fontSize="sm">
                  活跃用户
                </Text>
              </VStack>
            </CardBody>
          </Card>
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack spacing="8px">
                <Icon as={MdPeople} boxSize="32px" color="red.500" />
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.filter(u => u.role === 'admin').length}
                </Text>
                <Text color="gray.500" fontSize="sm">
                  管理员
                </Text>
              </VStack>
            </CardBody>
          </Card>
          <Card bg={bgColor} border="1px" borderColor={borderColor}>
            <CardBody>
              <VStack spacing="8px">
                <Icon as={MdPeople} boxSize="32px" color="orange.500" />
                <Text fontSize="2xl" fontWeight="bold" color={textColor}>
                  {users.filter(u => u.role === 'moderator').length}
                </Text>
                <Text color="gray.500" fontSize="sm">
                  版主
                </Text>
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* 搜索和筛选 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardBody>
            <HStack spacing="20px">
              <InputGroup flex="1">
                <InputLeftElement>
                  <Icon as={MdSearch} color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="搜索用户..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </InputGroup>
              <Select
                placeholder="选择角色"
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                w="200px"
              >
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </Select>
              <Button leftIcon={<MdAdd />} colorScheme="brand">
                添加用户
              </Button>
            </HStack>
          </CardBody>
        </Card>

        {/* 用户列表 */}
        <Card bg={bgColor} border="1px" borderColor={borderColor}>
          <CardHeader>
            <Heading size="md" color={textColor}>
              用户列表 ({filteredUsers.length})
            </Heading>
          </CardHeader>
          <CardBody>
            <Box overflowX="auto">
              <Table variant="simple">
                <Thead>
                  <Tr>
                    <Th color={textColor}>用户</Th>
                    <Th color={textColor}>角色</Th>
                    <Th color={textColor}>状态</Th>
                    <Th color={textColor}>最后登录</Th>
                    <Th color={textColor}>操作</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredUsers.map((user) => (
                    <Tr key={user.id}>
                      <Td>
                        <HStack spacing="12px">
                          <Avatar size="sm" name={user.avatar} />
                          <VStack align="start" spacing="4px">
                            <Text fontWeight="medium" color={textColor}>
                              {user.name}
                            </Text>
                            <Text fontSize="sm" color="gray.500">
                              {user.email}
                            </Text>
                          </VStack>
                        </HStack>
                      </Td>
                      <Td>
                        <Badge colorScheme={getRoleColor(user.role)} size="sm">
                          {getRoleLabel(user.role)}
                        </Badge>
                      </Td>
                      <Td>
                        <Badge colorScheme={getStatusColor(user.status)} size="sm">
                          {getStatusLabel(user.status)}
                        </Badge>
                      </Td>
                      <Td>
                        <Text fontSize="sm" color="gray.500">
                          {user.lastLogin}
                        </Text>
                      </Td>
                      <Td>
                        <HStack spacing="8px">
                          <IconButton
                            aria-label="查看"
                            icon={<MdVisibility />}
                            size="sm"
                            variant="ghost"
                          />
                          <IconButton
                            aria-label="编辑"
                            icon={<MdEdit />}
                            size="sm"
                            variant="ghost"
                          />
                          <Menu children={(
                            <>
                            <MenuButton
                              as={IconButton}
                              aria-label="更多操作"
                              icon={<MdMoreVert />}
                              size="sm"
                              variant="ghost"
                            />
                            <MenuList>
                              <MenuItem icon={<MdVisibility />}>
                                查看详情
                              </MenuItem>
                              <MenuItem icon={<MdEdit />}>
                                编辑用户
                              </MenuItem>
                              <MenuItem icon={<MdDelete />} color="red.500">
                                删除用户
                              </MenuItem>
                            </MenuList>
                            </>
                          )} />
                        </HStack>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </Box>
          </CardBody>
        </Card>
      </Flex>

      {/* 添加用户模态框 */}
      <Modal isOpen={isOpen} onClose={onClose} children={(
        <>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>添加新用户</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing="16px">
              <FormControl>
                <FormLabel>用户名</FormLabel>
                <Input placeholder="输入用户名" />
              </FormControl>
              <FormControl>
                <FormLabel>邮箱</FormLabel>
                <Input placeholder="输入邮箱地址" />
              </FormControl>
              <FormControl>
                <FormLabel>角色</FormLabel>
                <Select placeholder="选择角色">
                  <option value="user">用户</option>
                  <option value="moderator">版主</option>
                  <option value="admin">管理员</option>
                </Select>
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              取消
            </Button>
            <Button colorScheme="brand">
              添加用户
            </Button>
          </ModalFooter>
        </ModalContent>
        </>
      )} />
    </Box>
  );
} 